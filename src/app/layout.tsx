import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./holo.css";
import "@/styles/tokens.css";
import "@/styles/motion.css";
import "@/styles/z-index.css";
import "@/styles/modes.css";
import "@/styles/satellite.css";
import "@/styles/hyperion.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.bastionsimulation.com"),
  title: {
    default: BRAND.fullTitle,
    template: `%s · ${BRAND.name}`,
  },
  description:
    "Civilian pandemic preparedness simulator — SEIR spread, hospitals, MCM logistics, and policy drills on a C2 map.",
  icons: {
    icon: [{ url: "/bastion-mark.svg", type: "image/svg+xml" }],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: BRAND.fullTitle,
    description:
      "Civilian pandemic preparedness simulator — SEIR spread, hospitals, MCM logistics, and policy drills on a C2 map.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: BRAND.name }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#04060a",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="dns-prefetch" href="https://demotiles.maplibre.org" />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
