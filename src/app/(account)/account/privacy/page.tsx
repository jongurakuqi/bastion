import type { Metadata } from "next";

import { ThemeScript } from "@/components/brand";

import AccountView from "../screen";

export const metadata: Metadata = { title: "Records" };

export default function PrivacyPage() {
  return (
    <>
      <ThemeScript />
      <AccountView section="privacy" />
    </>
  );
}
