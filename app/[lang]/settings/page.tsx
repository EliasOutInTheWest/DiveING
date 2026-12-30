import type { Metadata } from 'next';
import SettingsForm from '@/components/social/SettingsForm';
import FinderSettings from '@/components/social/FinderSettings';
import SocialShell from '@/components/social/SocialShell';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: tr('Settings – DiveING') };
}

export default function SettingsPage() {
  return (
    <SocialShell>
      <SettingsForm />
      <FinderSettings />
    </SocialShell>
  );
}
