import "server-only";
import { headers } from "next/headers";
import { keyHeader, looksLikeKey, type KeyName, type KeyStatus } from "@/lib/keys";

const environment: Record<KeyName, string> = { openrouter: "OPENROUTER_API_KEY", sarvam: "SARVAM_API_KEY", gemini: "GEMINI_API_KEY" };

/** The key sent with this request, or the one in .env. The server never stores or logs either. */
export async function readKey(name: KeyName) {
  const sent = (await headers()).get(keyHeader(name))?.trim();
  return (sent && looksLikeKey(sent) ? sent : null) || process.env[environment[name]] || null;
}

/** Which keys .env provides. Only their last four characters reach the browser. */
export function keyStatus(): KeyStatus {
  const entry = (name: KeyName) => {
    const value = process.env[environment[name]] || "";
    return { source: value ? ("env" as const) : null, ending: value.slice(-4) };
  };
  return { openrouter: entry("openrouter"), sarvam: entry("sarvam"), gemini: entry("gemini") };
}
