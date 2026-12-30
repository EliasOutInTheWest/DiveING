import type { Metadata } from 'next';
import PeopleTabs from '@/components/social/PeopleTabs';
import SocialShell from '@/components/social/SocialShell';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: tr('People – DiveING'), description: tr('Find divers, hikers, campers and other adventurers and follow them.') };
}

export default async function PeoplePage() {
  await serverLang();
  return (
    <SocialShell>
      <h1 className="dv-title mb-4 text-3xl">{tr('Find people')}</h1>
      <PeopleTabs />
    </SocialShell>
  );
}
