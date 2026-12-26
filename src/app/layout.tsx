import type { Metadata } from "next";
import { Readex_Pro } from "next/font/google";
import "./globals.css";

const readexPro = Readex_Pro({
  subsets: ["arabic", "latin"],
  variable: "--font-readex-pro",
});

export const metadata: Metadata = {
  title: "محادثة إسماعيل",
  description: "تطبيق مراسلة",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={readexPro.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
