import type { Metadata } from "next";

import { ThemeScript } from "@/components/brand";
import Community from "@/components/community/Community";
import { toHandle } from "@/lib/community/board";
import { getUser } from "@/server/dal/users";
import { requireSignedIn } from "@/server/gate";
import { currentSession } from "@/server/http";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "C3",
  description: "Come into conclusions. The month's run, compared. The board clears when the month ends.",
};

export default async function ConclusionsPage() {
  await requireSignedIn();
  const session = await currentSession();
  const user = session ? await getUser(session.user_id) : null;
  return (
    <>
      <ThemeScript />
      <Community handle={toHandle(user?.display_name ?? "responder")} />
    </>
  );
}
