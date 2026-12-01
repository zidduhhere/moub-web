import { requestKeyHeaders } from "@/lib/keys";
import { loadKeys } from "./key-store";

/** Calls one of moub's server routes; throws a message that can be shown. */
export async function api<T>(path: string, body: Blob | object, signal?: AbortSignal): Promise<T> {
  const audio = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": audio ? "audio/wav" : "application/json", ...requestKeyHeaders(path, loadKeys()) },
      body: audio ? body : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("No connection. Check your network and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "Something went wrong. Try again.");
  return data as T;
}

export const reason = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
