import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import OfflineStatus from "@/components/OfflineStatus";
import AppNav from "@/components/nav/AppNav";
import { font } from "@/components/theme/font";
import "./globals.css";

export const metadata: Metadata = {
  // for the picture that chats show next to a link (app/opengraph-image.jpg)
  metadataBase: new URL(/^https?:\/\//.test(process.env.NEXT_PUBLIC_SITE_URL ?? "") ? process.env.NEXT_PUBLIC_SITE_URL! : "https://dive-ing-v1.vercel.app"),
  title: { default: "DiveING – Adventure Map", template: "%s" },
  description: "Diving, hiking, camping, tennis, volleyball and more: spots, courts, schools, photos and buddies on one map.",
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
