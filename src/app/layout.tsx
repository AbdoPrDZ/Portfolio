import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { pages } from "@/content/pages";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Pr's Land", template: "%s | Pr's Land" },
  description: pages.home.description,
};

export const viewport: Viewport = { themeColor: "#0a1526" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
