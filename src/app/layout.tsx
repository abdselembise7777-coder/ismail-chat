import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";
import "./globals.css";

// Generated fallbacks also contain Latin letters and would win over the Latin file, so only the last
// font in the stack gets one.
const readexArabic = localFont({
  src: "./fonts/readex-pro-arabic.woff2",
  variable: "--font-readex-arabic",
  weight: "160 700",
  adjustFontFallback: false,
});

const readexLatin = localFont({
  src: "./fonts/readex-pro-latin.woff2",
  variable: "--font-readex-latin",
  weight: "160 700",
});

const rakkas = localFont({
  src: "./fonts/rakkas-arabic.woff2",
  variable: "--font-rakkas",
  weight: "400",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
};

export const viewport: Viewport = {
  themeColor: "#6fc7d3",
  viewportFit: "cover",
  // Keeps the message box above the on-screen keyboard.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      // The sign-in page marks this element before React starts. See app/page.tsx.
      suppressHydrationWarning
      className={`${readexArabic.variable} ${readexLatin.variable} ${rakkas.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
