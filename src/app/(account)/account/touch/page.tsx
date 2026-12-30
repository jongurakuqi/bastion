import type { Metadata } from "next";
import Link from "next/link";

import { AppHeader, ThemeScript, ThemeToggle } from "@/components/brand";
import TouchBoard from "@/components/touch/TouchBoard";
import { loadTouchBaseline } from "@/lib/touch/load-baseline";
import "@/styles/touch.css";

import s from "@/components/account/account.module.css";

export const metadata: Metadata = { title: "Touch" };
export const dynamic = "force-dynamic";

export default function TouchAccountPage() {
  const { baseline, under } = loadTouchBaseline();
  return (
    <>
      <ThemeScript />
      <div className={s.shell}>
        <AppHeader section="Account" right={<ThemeToggle />} />
        <div className={s.columnWide}>
          <Link className={s.back} href="/account">Account</Link>
          <h1 className={s.pageTitle}>Touch</h1>
          <TouchBoard baseline={baseline} under={under} embedded />
        </div>
      </div>
    </>
  );
}
