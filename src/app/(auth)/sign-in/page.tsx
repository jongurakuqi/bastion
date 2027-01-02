import { redirect } from "next/navigation";

import GateScreen from "@/components/gate/GateScreen";
import { currentSession } from "@/server/http";

export const dynamic = "force-dynamic";

type Search = { verified?: string; deleted?: string; auth?: string; mfa?: string };

function providerNotice(code: string | undefined): { notice: string | null; alarm: boolean } {
  switch (code) {
    case "google_off":
      return { notice: "Google sign-in needs a client id and secret on this server.", alarm: false };
    case "apple_off":
      return { notice: "Apple sign-in needs a Services ID and key on this server.", alarm: false };
    case "denied":
      return { notice: "Sign-in was cancelled.", alarm: true };
    case "failed":
      return { notice: "Sign-in did not complete. Try again.", alarm: true };
    case "email":
      return { notice: "That provider did not share a confirmed email address.", alarm: true };
    case "limited":
      return { notice: "Too many attempts. Try again later.", alarm: true };
    default:
      return { notice: null, alarm: false };
  }
}

/** Sign-in stays on its own route now that / is the public landing page. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await currentSession();
  if (session) redirect("/dashboard");
  const sp = await searchParams;
  const verified = sp.verified === "1" ? "yes" : sp.verified === "0" ? "no" : null;
  const { notice, alarm } = providerNotice(sp.auth);
  return <GateScreen verified={verified} deleted={sp.deleted === "1"} notice={notice} alarm={alarm} mfa={sp.mfa === "1"} />;
}
