import Link from 'next/link';
import SocialShell from '@/components/social/SocialShell';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export default async function NotFound() {
  await serverLang();
  return (
    <SocialShell>
      <h1 className="dv-title text-3xl">{tr('This page does not exist')}</h1>
      <p className="mt-3 text-gray-600">{tr('The link is wrong or the page was removed.')}</p>
      <p className="mt-6">
        <Link href="/map" className="inline-block rounded-full bg-sky-600 px-6 py-2.5 font-semibold text-white hover:bg-sky-700">
          {tr('Open the map')}
        </Link>
      </p>
    </SocialShell>
  );
}
