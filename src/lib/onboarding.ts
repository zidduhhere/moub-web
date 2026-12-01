// The onboarding route, from the app's BrandDraftStore. Pure, so it tests without a browser.
import {
  asksReach, emptyBrand, intakeFields, isFilled, merge, voiceLimit,
  type Brand, type Extraction, type IntakeField, type Voice,
} from "./brand.ts";

export const roles = {
  founder: "Founder or owner",
  marketer: "Marketer",
  designer: "Designer",
  freelancer: "Freelancer or consultant",
  employee: "Work on a brand at a company",
  student: "Student",
  other: "Something else",
} as const;
export type Role = keyof typeof roles;

export const steps = [
  "callName", "role", "welcome",
  "name", "type", "offering", "rant", "heard", "gaps",
  "analyzing", "audience", "reach", "differentiator", "voice", "voicePreview",
  "typography", "palette", "logo", "tagline", "review", "complete",
] as const;
export type Step = (typeof steps)[number];

export type State = {
  step: Step;
  history: Step[];
  /** Opened from the brand board; the next move goes back there. */
  editing: boolean;
  /** Set once the brand was described out loud, so answered questions aren't asked again. */
  spoken: boolean;
  name: string;
  role: Role | null;
  brand: Brand;
  evidence: Extraction["evidence"];
  skipped: IntakeField[];
  error: string | null;
};

export type Action =
  | { type: "name"; value: string }
  | { type: "role"; value: Role }
  | { type: "brand"; patch: Partial<Brand> }
  | { type: "toggleVoice"; voice: Voice }
  | { type: "continue" }
  | { type: "skip" }
  | { type: "back" }
  | { type: "talk" }
  | { type: "heard"; extraction: Extraction }
  | { type: "answer"; field: IntakeField; extraction: Extraction | null; text: string }
  | { type: "edit"; step: Step }
  | { type: "restart" };

export const initialState: State = {
  step: "callName", history: [], editing: false, spoken: false, name: "", role: null,
  brand: emptyBrand, evidence: {}, skipped: [], error: null,
};

/** Fields the spoken setup still needs, in the order they're asked. */
export function missing(state: State): IntakeField[] {
  return intakeFields.filter(
    (f) => !isFilled(state.brand, f) && !state.skipped.includes(f) && (f !== "reach" || asksReach(state.brand.type)),
  );
}

function validationMessage({ step, name, role, brand }: State): string | null {
  if (step === "callName" && !name.trim()) return "Tell us what to call you to continue.";
  if (step === "role" && !role) return "Choose one to continue.";
  if (step === "name" && !brand.name.trim()) return "Enter a brand name to continue.";
  if (step === "type" && !brand.type) return "Choose the closest fit to continue.";
  if (step === "offering" && !brand.offering.trim()) return "Add a short description to continue.";
  return null;
}

/** The optional audience questions, skipping any the spoken setup already answered. */
function nextQuestion(state: State, after: "analyzing" | "audience" | "reach" | "differentiator"): Step {
  const order = ["audience", "reach", "differentiator"] as const;
  const rest = order.slice(order.indexOf(after as (typeof order)[number]) + 1);
  const found = rest.find((q) => {
    if (q === "reach" && !asksReach(state.brand.type)) return false;
    return !(state.spoken && isFilled(state.brand, q === "differentiator" ? "differentiators" : q));
  });
  return found ?? "voice";
}

function nextStep(state: State): Step {
  switch (state.step) {
    case "callName": return "role";
    case "role": return "welcome";
    case "welcome": return "name";
    case "name": return "type";
    case "type": return "offering";
    case "offering": return "analyzing";
    case "rant": return "heard";
    case "heard":
    case "gaps": return missing(state).length ? "gaps" : "analyzing";
    case "analyzing":
    case "audience":
    case "reach":
    case "differentiator": return nextQuestion(state, state.step);
    case "voice": return state.brand.voices.length ? "voicePreview" : "typography";
    case "voicePreview": return "typography";
    case "typography": return "palette";
    case "palette": return "logo";
    case "logo": return "tagline";
    case "tagline": return "review";
    case "review":
    case "complete": return "complete";
  }
}

function advance(state: State): State {
  if (state.editing) {
    // A new voice is still previewed before returning to the board.
    if (state.step !== "voice" || !state.brand.voices.length) {
      const history = state.history.slice(0, state.history.lastIndexOf("review"));
      return { ...state, step: "review", editing: false, history, error: null };
    }
  }
  const step = nextStep(state);
  // A gap question that leads to another gap question isn't a new page.
  const history = step === state.step ? state.history : [...state.history, state.step];
  return { ...state, step, history, error: null };
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "name":
      return { ...state, name: action.value, error: null };
    case "role":
      return { ...state, role: action.value, error: null };
    case "brand": {
      // The confirmed introduction was written from these facts.
      const stale = (["name", "type", "offering", "audience"] as const).some(
        (f) => f in action.patch && action.patch[f] !== state.brand[f],
      );
      const brand = { ...state.brand, ...(stale && { voiceSample: "" }), ...action.patch };
      return { ...state, brand, error: null };
    }
    case "toggleVoice": {
      const chosen = state.brand.voices;
      const voices = chosen.includes(action.voice)
        ? chosen.filter((v) => v !== action.voice)
        : chosen.length < voiceLimit ? [...chosen, action.voice] : chosen;
      return { ...state, brand: { ...state.brand, voices, voiceSample: "" } };
    }
    case "continue": {
      const error = validationMessage(state);
      if (error) return { ...state, error };
      const { brand } = state;
      return advance({
        ...state,
        name: state.name.trim(),
        brand: { ...brand, name: brand.name.trim(), offering: brand.offering.trim() },
      });
    }
    case "skip": {
      if (state.step !== "gaps") return advance(state);
      const field = missing(state)[0];
      if (!field) return advance(state);
      const next =
        field === "audience"
          ? { ...state, brand: { ...state.brand, audienceUndecided: true } }
          : { ...state, skipped: [...state.skipped, field] };
      return advance(next);
    }
    case "back": {
      const step = state.history.at(-1);
      if (!step) return state;
      return { ...state, step, history: state.history.slice(0, -1), editing: state.editing && step !== "review", error: null };
    }
    case "talk":
      return { ...state, step: "rant", history: [...state.history, state.step], error: null };
    case "heard":
      return advance({
        ...state,
        spoken: true,
        brand: merge(state.brand, action.extraction),
        evidence: { ...state.evidence, ...action.extraction.evidence },
      });
    case "answer": {
      let brand = action.extraction ? merge(state.brand, action.extraction, action.field) : state.brand;
      // A plain answer to a text question is its own value.
      const plain = action.text.trim();
      const isText = action.field === "name" || action.field === "offering" || action.field === "audience";
      if (!isFilled(brand, action.field) && plain && isText) brand = { ...brand, [action.field]: plain };
      if (!isFilled(brand, action.field)) {
        return { ...state, error: "I didn’t catch that. Try saying it another way." };
      }
      return advance({ ...state, brand });
    }
    case "edit":
      return { ...state, step: action.step, editing: true, history: [...state.history, "review"], error: null };
    case "restart":
      return { ...initialState, step: "welcome", name: state.name, role: state.role };
  }
}

/** Reads saved progress; anything missing or damaged starts over. */
export function parseState(raw: string | null): State {
  try {
    const saved = JSON.parse(raw ?? "");
    // The team pages are gone: progress saved on them moves to the screen after.
    if (saved?.step === "team") saved.step = "welcome";
    if (
      steps.includes(saved?.step) &&
      typeof saved.name === "string" &&
      (saved.role === null || Object.hasOwn(roles, saved.role))
    ) {
      // Older saves lack the brand fields; fill them in.
      const history = Array.isArray(saved.history) ? saved.history.filter((s: Step) => steps.includes(s)) : [];
      return { ...initialState, ...saved, history, brand: { ...emptyBrand, ...saved.brand }, error: null };
    }
  } catch {}
  return initialState;
}
