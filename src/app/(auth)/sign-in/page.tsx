import { redirect } from "next/navigation";

type Search = { verified?: string; deleted?: string };

/** The sign-in screen is the front door at /. Keep old links working. */
export default async function SignInPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const query = new URLSearchParams();
  if (sp.verified === "1" || sp.verified === "0") query.set("verified", sp.verified);
  if (sp.deleted === "1") query.set("deleted", "1");
  const suffix = query.toString();
  redirect(suffix ? `/?${suffix}` : "/");
}
