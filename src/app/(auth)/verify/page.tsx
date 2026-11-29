import Link from "next/link";

import { ThemeScript, AppHeader } from "@/components/brand";
import { requestContext } from "@/server/http";
import { verifyEmailToken } from "@/server/services/identity";

export const dynamic = "force-dynamic";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let ok = false;
  if (token) {
    try {
      await verifyEmailToken(token, await requestContext());
      ok = true;
    } catch {
      ok = false;
    }
  }
  return (
    <div style={{ minHeight: "100vh", background: "var(--bx-bg)", color: "var(--bx-text)" }}>
      <ThemeScript />
      <AppHeader homeHref="/" />
      <main style={{ maxWidth: 420, margin: "48px auto", padding: "0 20px" }}>
        <h1>{ok ? "Email verified" : "Link not valid"}</h1>
        <p>{ok ? "You can sign in now." : "This verification link is invalid or has already been used."}</p>
        <p><Link href="/sign-in">Continue to sign in</Link></p>
      </main>
    </div>
  );
}
