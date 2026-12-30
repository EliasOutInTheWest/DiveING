import type { Metadata } from 'next';
import LogbookView from '@/components/logbook/LogbookView';
import SocialShell from '@/components/social/SocialShell';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: tr('My logbook – DiveING') };
}

export default function LogbookPage() {
  return (
    <SocialShell>
      <LogbookView />
    </SocialShell>
  );
}
