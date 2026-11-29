import type { Metadata } from "next";

import { ThemeScript } from "@/components/brand";

import AccountView from "../screen";

export const metadata: Metadata = { title: "Call sign" };

export default function OperatorPage() {
  return (
    <>
      <ThemeScript />
      <AccountView section="personal" />
    </>
  );
}
