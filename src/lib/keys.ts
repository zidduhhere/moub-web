// The person's own service keys: kept in this browser, sent with the requests that need them.

export const keyNames = ["openrouter", "sarvam", "gemini"] as const;
export type KeyName = (typeof keyNames)[number];
export type Keys = Partial<Record<KeyName, string>>;
export type KeyStatus = Record<KeyName, { source: "browser" | "env" | null; ending: string }>;

export const keyStorage = "moub.keys.v1";
export const keyHeader = (name: KeyName) => `x-moub-${name}-key`;
/** Printable characters with no spaces, so it is safe to send as a header. */
export const looksLikeKey = (value: string) => value.length <= 300 && /^[\x21-\x7e]+$/.test(value);

/** Reads saved keys, dropping anything damaged. */
export function parseKeys(raw: string | null): Keys {
  try {
    const saved = JSON.parse(raw ?? "") ?? {};
    return Object.fromEntries(keyNames.flatMap((name) => {
      const value = typeof saved[name] === "string" ? saved[name].trim() : "";
      return value && looksLikeKey(value) ? [[name, value]] : [];
    }));
  } catch {
    return {};
  }
}

const uses: Record<string, KeyName[]> = {
  "/api/chat": ["openrouter"], "/api/creative": ["openrouter"], "/api/campaign": ["openrouter"], "/api/intake": ["openrouter"],
  "/api/suggest": ["openrouter"], "/api/logo": ["openrouter"], "/api/transcribe": ["sarvam"], "/api/speak": ["sarvam"], "/api/video": ["openrouter", "gemini"],
};

/** The headers for one route: only the keys that route uses. */
export const requestKeyHeaders = (path: string, keys: Keys): Record<string, string> =>
  Object.fromEntries((uses[path] ?? []).flatMap((name) => (keys[name] ? [[keyHeader(name), keys[name]]] : [])));

/** What's connected: a key saved here wins over one set on the server. */
export const keyStatusFrom = (server: KeyStatus, own: Keys) =>
  Object.fromEntries(keyNames.map((name) => {
    const key = own[name];
    return [name, key ? { source: "browser", ending: key.slice(-4) } : server[name]];
  })) as KeyStatus;
