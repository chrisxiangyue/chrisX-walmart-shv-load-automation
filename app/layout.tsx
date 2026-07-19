import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Load Builder — Walmart → SHV TMS",
  description: "Fetch Walmart freight tenders and push sanitized loads to SHV TMS",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
