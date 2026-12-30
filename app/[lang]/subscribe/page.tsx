import type { Metadata } from 'next';
import SubscribeView from '@/components/billing/SubscribeView';
import SocialShell from '@/components/social/SocialShell';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: 'DiveING Plus', description: tr('Unlimited photos and videos, feed boost, golden frame and logbook. 14 days free, then $1.99 per month.') };
}

type Props = { searchParams: Promise<{ checkout?: string }> };

export default async function SubscribePage({ searchParams }: Props) {
  const { checkout } = await searchParams;
  return (
    <SocialShell>
      <SubscribeView checkout={checkout} />
    </SocialShell>
  );
}
