import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Trisha Multi Digital - ISP Billing & RADIUS System",
  description: "Sistem billing ISP untuk voucher hotspot dan PPPoE dengan integrasi MikroTik RADIUS. Built with Next.js, TypeScript, and Tailwind CSS.",
  keywords: ["Trisha Multi Digital", "ISP", "billing", "RADIUS", "MikroTik", "PPPoE", "hotspot", "voucher"],
  authors: [{ name: "Trisha Multi Digital Team" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "Trisha Multi Digital - ISP Billing System",
    description: "Sistem billing ISP dengan integrasi RADIUS MikroTik",
    siteName: "Trisha Multi Digital",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Trisha Multi Digital - ISP Billing System",
    description: "Sistem billing ISP dengan integrasi RADIUS MikroTik",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
