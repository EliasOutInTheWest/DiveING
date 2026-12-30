import type { Metadata } from 'next';
import SchoolPage from '@/components/school/SchoolPage';
import SocialShell from '@/components/social/SocialShell';
import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { data } = await supabase.from('schools').select('name,tagline,description').eq('id', id).maybeSingle();
  const s = data as { name: string; tagline: string | null; description: string | null } | null;
  await serverLang();
  return { title: s ? `${s.name} – DiveING` : tr('Dive school – DiveING'), description: s?.tagline ?? s?.description?.slice(0, 160) ?? undefined };
}

export default async function SchoolRoute({ params }: Props) {
  const { id } = await params;
  return (
    <SocialShell wide>
      <SchoolPage id={id} />
    </SocialShell>
  );
}
