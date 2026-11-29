import Link from "next/link";

import { AppHeader, ThemeScript } from "@/components/brand";
import { requestContext } from "@/server/http";
import { notMe } from "@/server/services/identity";

export const dynamic = "force-dynamic";

export default async function NotMePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let ok = false;
  if (token) {
    try {
      await notMe(token, await requestContext());
      ok = true;
    } catch {
      ok = false;
    }
  }
  return (
    <div style={{ minHeight: "100vh", background: "var(--bx-bg)", color: "var(--bx-text)" }}>
      <ThemeScript />
      <AppHeader homeHref="/" />
      <main style={{ maxWidth: 480, margin: "48px auto", padding: "0 20px" }}>
        <h1>{ok ? "Account secured" : "Link not valid"}</h1>
        <p>{ok ? "Every session was signed out and a password reset was sent." : "This link is invalid or has already been used."}</p>
        <p><Link href="/sign-in">Sign in</Link></p>
      </main>
    </div>
  );
}
