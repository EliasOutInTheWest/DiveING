import type { Metadata } from 'next';
import FeedApp from '@/components/FeedApp';
import '@/components/theme/theme.css';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: tr('Feed – DiveING'), description: tr('Photos and videos from dive spots, courts and trails, recommended for you.') };
}

export default function FeedPage() {
  return (
    <main className={`dv dv-feed h-dvh w-screen`}>
      <FeedApp />
    </main>
  );
}
