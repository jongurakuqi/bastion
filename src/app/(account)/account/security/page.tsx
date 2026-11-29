import type { Metadata } from "next";

import { ThemeScript } from "@/components/brand";

import AccountView from "../screen";

export const metadata: Metadata = { title: "Access" };

export default function SecurityPage() {
  return (
    <>
      <ThemeScript />
      <AccountView section="security" />
    </>
  );
}
