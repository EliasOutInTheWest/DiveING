import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import OfflineStatus from "@/components/OfflineStatus";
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

export const metadata: Metadata = {
  title: { default: "DiveING – Adventure Map", template: "%s" },
  description: "Dive, hike, camp, bike, climb and paddle: spots, schools, photos and buddies on one map.",
  applicationName: "DiveING",
  appleWebApp: { capable: true, title: "DiveING", statusBarStyle: "black" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0a2234",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <PwaRegister />
        <OfflineStatus />
      </body>
    </html>
  );
}
