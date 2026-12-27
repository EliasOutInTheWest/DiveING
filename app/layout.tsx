import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import OfflineStatus from "@/components/OfflineStatus";
import AppNav from "@/components/nav/AppNav";
import { font } from "@/components/theme/font";
import "./globals.css";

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
      className={`${font.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {/* lives here, not in the pages, so it stays in place and the highlight glides to the next page */}
        <AppNav />
        <PwaRegister />
        <OfflineStatus />
      </body>
    </html>
  );
}
