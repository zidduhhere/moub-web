import { connection } from "next/server";
import { Suspense } from "react";
import { Loader } from "@/components/loader";
import { Moub } from "@/components/moub";
import { SignIn } from "@/components/sign-in";
import { getAuth0 } from "@/lib/auth0";
import { keyStatus } from "@/lib/server/keys";

export default function Home() {
  return (
    <Suspense fallback={<div className="grid flex-1 place-items-center"><Loader size={72} /></div>}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  // Keys come from the running container, so never decide this at build time.
  await connection();
  const auth0 = getAuth0();
  const keys = await keyStatus();
  // Until the Auth0 keys are set, the sign-in page lets people in without a code.
  if (!auth0) return <Moub account={null} keys={keys} />;
  const session = await auth0.getSession();
  if (!session) return <SignIn />;
  const { sub, email } = session.user;
  return <Moub account={{ userId: sub, email: email ?? "" }} keys={keys} />;
}
