import type { Dispatch } from "react";
import type { Action, State, Step } from "@/lib/onboarding";

export type StepProps = { state: State; dispatch: Dispatch<Action> };

const brandRail: Step[] = [
  "name", "type", "offering", "analyzing", "audience", "differentiator",
  "voice", "typography", "palette", "logo", "tagline", "review",
];

/** Optional screens share their neighbour's slot. */
export function railFor(step: Step) {
  const slot = step === "reach" ? "audience" : step === "voicePreview" ? "voice" : step;
  return { current: Math.max(0, brandRail.indexOf(slot)), count: brandRail.length, label: "Your brand" };
}

/** Props every question screen shares. */
export const nav = ({ state, dispatch }: StepProps) => ({
  rail: railFor(state.step),
  onSubmit: () => dispatch({ type: "continue" }),
  onBack: state.history.length ? () => dispatch({ type: "back" }) : undefined,
  onSkip: () => dispatch({ type: "skip" }),
});
