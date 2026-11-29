import type { Metadata } from "next";

import { ThemeScript } from "@/components/brand";

import AccountView from "./screen";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <>
      <ThemeScript />
      <AccountView section="home" />
    </>
  );
}
