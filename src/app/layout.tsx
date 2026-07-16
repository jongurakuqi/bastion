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
    "Interactive 3D global economic console — nation assessments, maritime chokepoints, and live orbital layers.",
  icons: {
    icon: [{ url: "/logo.svg", type: "image/svg+xml" }],
    apple: "/logo.svg",
  },
  openGraph: {
    title: BRAND.fullTitle,
    description:
      "Interactive 3D global economic console — nation assessments, maritime chokepoints, and live orbital layers.",
    images: [{ url: "/stellar-wordmark.png", width: 1024, height: 399, alt: BRAND.name }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#05070b",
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
        <link rel="dns-prefetch" href="https://unpkg.com" />
        <link rel="preconnect" href="https://unpkg.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://gibs.earthdata.nasa.gov" />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
