import type { Metadata } from "next";
import { Suspense } from "react";

import { AppHeader, ThemeScript } from "@/components/brand";
import ResetForm from "@/components/account/ResetForm";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPage() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bx-bg)", color: "var(--bx-text)" }}>
      <ThemeScript />
      <AppHeader homeHref="/" />
      <Suspense fallback={null}>
        <ResetForm />
      </Suspense>
    </div>
  );
}
