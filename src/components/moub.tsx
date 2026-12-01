"use client";

import { useState, useSyncExternalStore } from "react";
import type { KeyStatus } from "@/lib/keys";
import { clearKeys } from "./key-store";
import { KeysProvider } from "./keys";
import { Loader } from "./loader";
import { Onboarding } from "./onboarding";
import { PrototypeNotice } from "./prototype-notice";
import { SignIn } from "./sign-in";

const prototypeEmail = "moub.prototype.email";
const subscribe = () => () => {};

type Props = {
  /** Null until the Auth0 keys are set: sign-in is then a prototype that verifies nothing. */
  account: { userId: string; email: string } | null;
  keys: KeyStatus;
};

export function Moub(props: Props) {
  const inBrowser = useSyncExternalStore(subscribe, () => true, () => false);
  if (!inBrowser) return <div className="grid flex-1 place-items-center"><Loader size={72} /></div>;
  return <Session {...props} />;
}

function Session({ account, keys }: Props) {
  const [typed, setTyped] = useState(() => {
    try {
      return localStorage.getItem(prototypeEmail);
    } catch {
      return null;
    }
  });

  function enter(email: string) {
    try {
      localStorage.setItem(prototypeEmail, email);
    } catch {}
    setTyped(email);
  }

  function leave() {
    clearKeys();
    window.history.replaceState(null, "", "/");
    try {
      sessionStorage.clear();
      localStorage.removeItem(prototypeEmail);
    } catch {}
    if (!account) return setTyped(null);
    // A full page load: Auth0 handles this route, not Next.
    window.location.href = new URL("/auth/logout", window.location.origin).href;
  }

  const email = account?.email ?? typed;
  if (email === null) return <SignIn onPrototypeEnter={enter} />;

  return (
    <KeysProvider status={keys}>
      <Onboarding userId={account?.userId ?? "guest"} email={email} onSignedOut={leave} />
      <PrototypeNotice />
    </KeysProvider>
  );
}
