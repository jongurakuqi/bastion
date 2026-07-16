import type { Metadata } from "next";
import { Instrument_Serif, Source_Sans_3 } from "next/font/google";
import SiteHeader from "@/components/aapex/SiteHeader";
import SiteFooter from "@/components/aapex/SiteFooter";
import { INSTITUTE } from "@/lib/aapex/content";
import "./aapex.css";

const display = Instrument_Serif({
  variable: "--font-aapex-display",
  subsets: ["latin"],
  weight: "400",
});

const body = Source_Sans_3({
  variable: "--font-aapex-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${INSTITUTE.shortName} — ${INSTITUTE.name}`,
    template: `%s · ${INSTITUTE.shortName}`,
  },
  description:
    "Transatlantic research on free expression, democratic resilience, and innovation policy.",
  openGraph: {
    title: INSTITUTE.legalName,
    description:
      "Where free expression meets responsible innovation across the Atlantic.",
    type: "website",
  },
};

export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div
      className={`${display.variable} ${body.variable} aapex-root min-h-screen flex flex-col`}
    >
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}
