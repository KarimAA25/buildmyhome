import type { Metadata } from "next";
import { Manrope, Montserrat } from "next/font/google";
import "./globals.css";

// Montserrat for display type (per the EdenFrame brand board), Manrope for
// body copy — both geometric, so they sit well next to the wordmark.
const display = Montserrat({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-display" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "EdenFrame — Imagine · Estimate · Connect",
  description:
    "Reimagine your space with AI: visualize your renovation from a photo, video or voice, and get an itemized cost estimate.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
