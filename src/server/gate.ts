import "server-only";

import { redirect } from "next/navigation";

import { currentSession } from "./http";

/** Command dashboard, console, and account pages call this. The sign-in globe stays public. */
export async function requireSignedIn(): Promise<void> {
  const session = await currentSession();
  if (!session) redirect("/");
}
