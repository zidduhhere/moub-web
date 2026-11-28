"use client";

import { useEffect, useReducer, useState, useSyncExternalStore } from "react";
import { parseState, reduce, roles, type Role } from "@/lib/onboarding";
import { team } from "@/lib/team";
import { BrandFonts } from "./brand-fonts";
import { BrandKit } from "./brand-kit";
import { BrandMark } from "./brand-mark";
import { Analyzing, BrandQuestion } from "./brand-questions";
import { Colors, LogoStep, Tagline, Typography, VoicePreview } from "./design-steps";
import { KeyPrompt, useKeys } from "./keys";
import { Loader } from "./loader";
import { Question } from "./scaffold";
import { TeamBadge } from "./team-badge";
import { TeamShowcase } from "./team-showcase";
import { accents, ActionButton, ChoiceRow, ErrorLine, QuietButton, TextField } from "./ui";
import { Gaps, Heard, Rant } from "./voice-intake";
import { WorkspaceShell } from "./workspace";
import { useWorkspace } from "./workspace-store";

type Props = {
  userId: string;
  email: string;
  onSignedOut: () => void;
};

const subscribe = () => () => {};

export function Onboarding(props: Props) {
  // Progress lives in the browser, so render only once we're in it.
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  if (!inBrowser) return <div className="grid flex-1 place-items-center"><Loader size={72} /></div>;
  return <Flow {...props} />;
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function Flow({ userId, email, onSignedOut }: Props) {
  const { ai, speech, ask, askToSpeak } = useKeys();
  const storageKey = `moub.onboarding.v1:${userId}`;
  const [state, dispatch] = useReducer(reduce, storageKey, (key) => parseState(read(key)));
  const [saveFailed, setSaveFailed] = useState(false);
  // Held here so pictures keep generating while the brand is being edited.
  const workspace = useWorkspace(userId, state.brand);
  async function signOut() {
    if (!window.confirm("Sign out? Your brand, chats and posters in this browser will be deleted.")) return;
    await workspace.reset();
    try {
      localStorage.removeItem(storageKey);
    } catch {}
    onSignedOut();
  }

  useEffect(() => {
    let failed = false;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      failed = true;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reports the outcome of a write
    setSaveFailed(failed);
  }, [storageKey, state]);

  // Braces matter: newer browsers return a promise, which React would call as cleanup.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [state.step]);

  return (
    <>
      <BrandFonts pairing={state.brand.fontPairing} />
      {(saveFailed || workspace.saveFailed) && (
        <p role="alert" className="fixed inset-x-4 bottom-3 z-10 rounded-full bg-elevated px-4 py-2 text-center text-sm text-error print:hidden">
          We couldn’t save your changes on this device.
        </p>
      )}
      {screen()}
    </>
  );

  function screen() {
    const next = () => dispatch({ type: "continue" });
    const step = { state, dispatch };
    const about = (current: number) => ({ current, count: 2, label: "About you" });

    switch (state.step) {
      case "callName":
        return (
          <Question key="callName" rail={about(0)} title="What should we call you?" helper="A first name or nickname is perfect." onSubmit={next}>
            <TextField label="Your name" placeholder="e.g. Maya" value={state.name} error={state.error} maxLength={60} autoFocus
              autoComplete="given-name" enterKeyHint="next" onChange={(e) => dispatch({ type: "name", value: e.target.value })} />
          </Question>
        );
      case "role":
        return (
          <Question key="role" rail={about(1)} title="What’s your role?" helper="Pick the closest one." onSubmit={next}
            onBack={() => dispatch({ type: "back" })}>
            <fieldset className="flex w-full flex-col gap-2">
              <legend className="sr-only">Your role</legend>
              {(Object.keys(roles) as Role[]).map((role, i) => (
                <ChoiceRow key={role} title={roles[role]} accent={accents[i % accents.length]} selected={state.role === role}
                  onSelect={() => dispatch({ type: "role", value: role })} />
              ))}
              {state.error && <ErrorLine>{state.error}</ErrorLine>}
            </fieldset>
          </Question>
        );
      case "team":
        return <TeamShowcase onDone={next} />;
      case "welcome":
        return <Welcome name={state.name} email={email} onType={next} onTalk={() => askToSpeak(() => dispatch({ type: "talk" }))}
          onSignOut={signOut} connected={ai} onKeys={ask} />;
      case "rant":
        return <Rant key="rant" {...step} canSpeak={speech} />;
      case "heard":
        return <Heard key="heard" {...step} />;
      case "gaps":
        return <Gaps key="gaps" {...step} canSpeak={speech} />;
      case "analyzing":
        return <Analyzing key="analyzing" {...step} />;
      case "voicePreview":
        return <VoicePreview key={`voicePreview-${ai}`} {...step} />;
      case "typography":
        return <Typography key="typography" {...step} />;
      case "palette":
        return <Colors key="palette" {...step} />;
      case "logo":
        return <LogoStep key="logo" {...step} />;
      case "tagline":
        return <Tagline key={`tagline-${ai}`} {...step} />;
      case "review":
        return <BrandKit key="review" {...step} saved={false} />;
      case "complete":
        return <WorkspaceShell {...step} workspace={workspace} email={email} onSignOut={signOut} />;
      default:
        return <BrandQuestion key={state.step} {...step} />;
    }
  }
}

function Welcome({ name, email, onType, onTalk, onSignOut, connected, onKeys }: {
  name: string; email: string; onType: () => void; onTalk: () => void; onSignOut: () => void;
  connected: boolean; onKeys: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 px-5 py-8 text-center">
      <div className="reveal"><BrandMark /></div>
      <h1 className="reveal text-[40px] leading-[1.15] font-medium text-balance sm:text-[46px]" style={{ animationDelay: "150ms" }}>
        Nice to meet you,<br />
        <span className="break-words">{name}.</span>
      </h1>
      <p className="reveal max-w-[400px] text-sm text-ink-muted" style={{ animationDelay: "300ms" }}>
        Let’s start with a few questions about your brand. Type your answers, or talk them through with Wispr if you’d rather speak.
      </p>
      <div className="reveal mt-3 flex w-full max-w-[400px] items-center gap-4 rounded-[22px] border border-hairline bg-elevated/60 p-4 text-left" style={{ animationDelay: "450ms" }}>
        <TeamBadge member={team[0]} size={52} />
        <div className="flex flex-col gap-1.5">
          <p className="text-[15px] font-medium">This is Wispr, your brand manager.</p>
          <p className="text-[13px] text-ink-muted">Want to talk it through out loud? It takes a few minutes.</p>
        </div>
      </div>
      {!connected && <KeyPrompt>Add your OpenRouter key so Wispr and the team can work. Without it you can still type your brand in.</KeyPrompt>}
      <div className="reveal mt-3 flex w-full flex-col items-center gap-1" style={{ animationDelay: "600ms" }}>
        <ActionButton onClick={onType}>Type the answers</ActionButton>
        <QuietButton onClick={onTalk}>Talk with Wispr</QuietButton>
        {connected && <QuietButton onClick={onKeys} className="text-xs">API keys</QuietButton>}
      </div>
      <div className="flex max-w-full items-center gap-2.5 text-xs text-ink-muted">
        <span className="truncate">{email}</span>
        <button type="button" onClick={onSignOut} className="min-h-11 shrink-0 px-2 text-error underline">Sign out</button>
      </div>
    </main>
  );
}
