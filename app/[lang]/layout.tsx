import type { Metadata, Viewport } from "next";
import PwaRegister from "@/components/PwaRegister";
import OfflineStatus from "@/components/OfflineStatus";
import AppNav from "@/components/nav/AppNav";
import { font } from "@/components/theme/font";
import LangProvider from "@/components/i18n/LangProvider";
import { tr } from "@/lib/i18n";
import { LANGS } from "@/lib/i18n/config";
import { serverLang } from "@/lib/i18n/server";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return {
    // for the picture that chats show next to a link (app/opengraph-image.jpg)
    metadataBase: new URL(/^https?:\/\//.test(process.env.NEXT_PUBLIC_SITE_URL ?? "") ? process.env.NEXT_PUBLIC_SITE_URL! : "https://dive-ing-v1.vercel.app"),
    title: { default: tr('DiveING – Adventure Map'), template: "%s" },
    description: tr("Diving, hiking, camping, tennis, volleyball and more: spots, courts, schools, photos and buddies on one map."),
    applicationName: "DiveING",
    appleWebApp: { capable: true, title: "DiveING", statusBarStyle: "black" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
    formatDetection: { telephone: false },
  };
}

// one finished version of every page per language
export const generateStaticParams = () => LANGS.map((l) => ({ lang: l.code }));

export const viewport: Viewport = {
  themeColor: "#0a2234",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { lang, dict } = await serverLang();
  return (
    <html
      lang={lang === "zh" ? "zh-CN" : lang}
      className={`${font.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LangProvider lang={lang} dict={dict}>
          {children}
          {/* lives here, not in the pages, so it stays in place and the highlight glides to the next page */}
          <AppNav />
          <PwaRegister />
          <OfflineStatus />
        </LangProvider>
      </body>
    </html>
  );
}
