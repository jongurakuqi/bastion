import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: BRAND.fullTitle,
  description:
    "An interactive 3D global economic console that analyzes each nation's economy and advises students.",
  icons: {
    icon: [{ url: "/logo.svg", type: "image/svg+xml" }],
    apple: "/logo.svg",
  },
  openGraph: {
    title: BRAND.fullTitle,
    description:
      "Interactive 3D global economic console — nation assessments, maritime chokepoints, live orbital layers.",
    images: [{ url: "/stellar-wordmark.png", width: 1024, height: 399, alt: BRAND.name }],
  },
};

export default function ConsoleLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="h-[100dvh] overflow-hidden bg-[var(--background)]">{children}</div>
  );
}
