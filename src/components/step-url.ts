"use client";

import { useEffect, useRef, type Dispatch } from "react";
import type { Action, State, Step } from "@/lib/onboarding";
import { stepFromPath, stepPath } from "@/lib/routes";

/** Keeps the address on the current onboarding step, and makes the browser's back button go back a step. */
export function useStepUrl(state: State, dispatch: Dispatch<Action>) {
  const latest = useRef(state);
  useEffect(() => { latest.current = state; });
  const shown = useRef<{ step: Step; depth: number } | null>(null);

  useEffect(() => {
    const before = shown.current;
    shown.current = { step: state.step, depth: latest.current.history.length };
    const at = window.location.pathname;
    if (state.step === "complete") {
      // Setup is over: leave its addresses behind. Workspace addresses stay as they are.
      if (at.startsWith("/onboarding")) window.history.replaceState(null, "", "/");
      return;
    }
    const path = stepPath(state.step);
    if (at === path) return;
    // Going deeper adds to history. A first load, a step back or leaving a passing screen replaces.
    const deeper = before && before.step !== "analyzing" && latest.current.history.length > before.depth;
    window.history[deeper ? "pushState" : "replaceState"](null, "", path);
  }, [state.step]);

  useEffect(() => {
    function moved() {
      const { step, history } = latest.current;
      const at = window.location.pathname;
      if (step === "complete") {
        if (at.startsWith("/onboarding")) window.history.replaceState(null, "", "/");
        return;
      }
      const target = stepFromPath(at);
      if (target === step) return;
      const index = target ? history.lastIndexOf(target) : -1;
      // Ahead of the answers given, or elsewhere: stay put.
      if (index < 0) return window.history.replaceState(null, "", stepPath(step));
      for (let i = history.length; i > index; i--) dispatch({ type: "back" });
    }
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [dispatch]);
}
