"use client";

import { useEffect, useRef, useState } from "react";
import { api, reason } from "./api";

const rate = 16_000;
const chunk = rate * 28; // Sarvam takes up to 30 seconds at a time.
const limitSeconds = 120;

function wav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Blob([view], { type: "audio/wav" });
}

/** The recording as 16 kHz mono samples, whatever format the browser captured. */
async function decode(recording: Blob): Promise<Float32Array> {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await recording.arrayBuffer());
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * rate)), rate);
    const source = offline.createBufferSource();
    source.buffer = audio;
    source.connect(offline.destination);
    source.start();
    return (await offline.startRendering()).getChannelData(0);
  } finally {
    void context.close();
  }
}

/** Microphone → Sarvam transcript. Audio stays in memory and is dropped on close. */
export function useRecorder(onText: (text: string) => void) {
  const [stage, setStage] = useState<"idle" | "listening" | "working">("idle");
  const [error, setError] = useState<string | null>(null);
  const active = useRef<MediaRecorder | null>(null);
  // Live microphone level 0…1, mutated in place so the recording animation
  // can read it every frame without re-rendering. Matches the native app's
  // RMS × 9 scaling with a fast attack and a smooth decay.
  const level = useRef(0);
  const meter = useRef<{ context: AudioContext; frame: number } | null>(null);
  const run = useRef(0);
  const timer = useRef<number>(undefined);
  const latest = useRef(onText);
  useEffect(() => { latest.current = onText; });

  function stopMeter() {
    if (!meter.current) return;
    cancelAnimationFrame(meter.current.frame);
    void meter.current.context.close();
    meter.current = null;
    level.current = 0;
  }

  function cancel() {
    run.current += 1;
    stopMeter();
    window.clearTimeout(timer.current);
    const recorder = active.current;
    active.current = null;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorder?.stream.getTracks().forEach((t) => t.stop());
    setStage("idle");
  }
  useEffect(() => () => cancel(), []);

  async function start() {
    setError(null);
    const mine = ++run.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("I couldn’t use the microphone. Allow it in your browser, or type instead.");
      return;
    }
    if (mine !== run.current) return stream.getTracks().forEach((t) => t.stop());
    // Metering is decorative: the recording animation reads the level, so a
    // failure here must never cost the person their recording.
    stopMeter();
    try {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      const sample = () => {
        if (!meter.current) return;
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += v * v;
        const scaled = Math.min(1, Math.sqrt(sum / data.length) * 9);
        level.current = Math.max(scaled, level.current * 0.86);
        meter.current.frame = requestAnimationFrame(sample);
      };
      meter.current = { context, frame: requestAnimationFrame(sample) };
    } catch { /* no meter, no problem */ }
    const recorder = new MediaRecorder(stream);
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = async () => {
      stopMeter();
      stream.getTracks().forEach((t) => t.stop());
      if (mine !== run.current) return;
      setStage("working");
      try {
        const samples = await decode(new Blob(parts, { type: recorder.mimeType }));
        if (samples.length < rate) throw new Error("I didn’t hear anything. Try again, or type it.");
        const texts: string[] = [];
        for (let at = 0; at < samples.length; at += chunk) {
          const result = await api<{ transcript: string }>("/api/transcribe", wav(samples.subarray(at, at + chunk)));
          texts.push(result.transcript);
        }
        const text = texts.join(" ").trim();
        if (!text) throw new Error("I didn’t hear anything. Try again, or type it.");
        if (mine === run.current) latest.current(text);
      } catch (e) {
        if (mine === run.current) setError(reason(e));
      }
      if (mine === run.current) setStage("idle");
    };
    active.current = recorder;
    recorder.start();
    setStage("listening");
    timer.current = window.setTimeout(() => recorder.state === "recording" && recorder.stop(), limitSeconds * 1000);
  }

  function toggle() {
    if (stage === "idle") void start();
    else if (stage === "listening") {
      window.clearTimeout(timer.current);
      active.current?.stop();
    }
  }

  return { stage, error, level, toggle, cancel };
}
