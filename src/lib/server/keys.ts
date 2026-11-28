import "server-only";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

// Keys typed into the app are kept here, on the server. In Docker this is a volume.
// They take precedence over .env and are never sent back to the browser.
const directory = process.env.DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data");
const file = path.join(/* turbopackIgnore: true */ directory, "keys.json");

export const keyNames = ["openrouter", "sarvam", "gemini"] as const;
export type KeyName = (typeof keyNames)[number];
const environment: Record<KeyName, string> = { openrouter: "OPENROUTER_API_KEY", sarvam: "SARVAM_API_KEY", gemini: "GEMINI_API_KEY" };

async function stored(): Promise<Partial<Record<KeyName, string>>> {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("Couldn't read saved keys:", error);
    return {};
  }
}

export async function readKey(name: KeyName) {
  return (await stored())[name] || process.env[environment[name]] || null;
}

export type KeyStatus = Record<KeyName, { source: "app" | "env" | null; ending: string }>;

export async function keyStatus(): Promise<KeyStatus> {
  const saved = await stored();
  const entry = (name: KeyName) => {
    const value = saved[name] || process.env[environment[name]] || "";
    const source = saved[name] ? ("app" as const) : value ? ("env" as const) : null;
    return { source, ending: value.slice(-4) };
  };
  return { openrouter: entry("openrouter"), sarvam: entry("sarvam"), gemini: entry("gemini") };
}

/** An empty string removes a saved key; names left out are unchanged. */
export async function saveKeys(changes: Partial<Record<KeyName, string>>) {
  const next = { ...(await stored()), ...changes };
  for (const name of keyNames) if (!next[name]) delete next[name];
  await mkdir(directory, { recursive: true });
  const temporary = `${file}.tmp`;
  await writeFile(temporary, JSON.stringify(next), { mode: 0o600 });
  await chmod(temporary, 0o600);
  await rename(temporary, file);
}
