import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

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
  title: {
    default: BRAND.fullTitle,
    template: `%s · ${BRAND.name}`,
  },
  description:
    "Browser-native ICBM ballistic-trajectory simulator built on open-source arsenal data — a strategic-stability analytical wargame.",
  icons: {
    icon: [{ url: "/logo.svg", type: "image/svg+xml" }],
    apple: "/logo.svg",
  },
  openGraph: {
    title: BRAND.fullTitle,
    description:
      "Browser-native ICBM ballistic-trajectory simulator built on open-source arsenal data — a strategic-stability analytical wargame.",
    images: [{ url: "/stellar-wordmark.png", width: 1024, height: 399, alt: BRAND.name }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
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
