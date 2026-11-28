import "server-only";
import { Auth0Client } from "@auth0/nextjs-auth0/server";

const required = ["AUTH0_DOMAIN", "AUTH0_CLIENT_ID", "AUTH0_CLIENT_SECRET", "AUTH0_SECRET"];
let client: Auth0Client | null = null;

/** Null until the keys are set, so the app still starts without them. */
export function getAuth0(): Auth0Client | null {
  if (required.some((key) => !process.env[key])) return null;
  return (client ??= new Auth0Client());
}
