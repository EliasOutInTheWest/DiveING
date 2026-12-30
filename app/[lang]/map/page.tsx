import type { Metadata } from 'next';
import MapApp from '@/components/MapApp';
import '@/components/theme/theme.css';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: tr('Map – DiveING'), description: tr('Dive spots, courts, trails, schools, boat routes, depth map, photos and reviews.') };
}

export default function MapPage() {
  return (
    <main className={`dv h-screen w-screen`}>
      <MapApp />
    </main>
  );
}
