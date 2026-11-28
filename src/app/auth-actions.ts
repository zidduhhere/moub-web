"use server";

import { redirect } from "next/navigation";
import { getAuth0 } from "@/lib/auth0";

export type AuthResult = { error: string } | null;

const notConfigured = "moub isn't connected to Auth0 yet.";
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;

function message(error: unknown): string {
  const { code, cause } = (error ?? {}) as { code?: string; cause?: { error?: string } };
  const reason = cause?.error ?? code;
  if (reason === "invalid_grant") return "That code didn't work. Check it and try again.";
  if (reason === "too_many_requests" || reason === "too_many_attempts")
    return "Too many tries. Wait a few minutes, then try again.";
  console.error("Auth0 sign-in failed:", error);
  return "We couldn't reach sign-in. Try again.";
}

export async function sendCode(email: string): Promise<AuthResult> {
  const auth0 = getAuth0();
  if (!auth0) return { error: notConfigured };
  const address = String(email).trim();
  if (!isEmail(address)) return { error: "Enter a valid email address." };
  try {
    await auth0.passwordless.start({ connection: "email", email: address, send: "code" });
  } catch (error) {
    return { error: message(error) };
  }
  return null;
}

export async function verifyCode(email: string, verificationCode: string): Promise<AuthResult> {
  const auth0 = getAuth0();
  if (!auth0) return { error: notConfigured };
  const address = String(email).trim();
  if (!isEmail(address) || !/^\d{6}$/.test(String(verificationCode)))
    return { error: "Enter the 6-digit code." };
  try {
    await auth0.passwordless.verify({ connection: "email", email: address, verificationCode });
  } catch (error) {
    return { error: message(error) };
  }
  redirect("/");
}
