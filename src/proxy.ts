import { NextResponse, type NextRequest } from "next/server";
import { getAuth0 } from "@/lib/auth0";

// Serves /auth/logout and keeps the session cookie fresh.
export async function proxy(request: NextRequest) {
  return getAuth0()?.middleware(request) ?? NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.png).*)"],
};
