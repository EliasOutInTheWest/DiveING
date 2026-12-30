import type { Metadata } from 'next';
import { Suspense } from 'react';
import ChatApp from '@/components/chat/ChatApp';
import SocialShell from '@/components/social/SocialShell';
import { tr } from '@/lib/i18n';
import { serverLang } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  await serverLang();
  return { title: tr('Chat – DiveING') };
}

export default async function ChatPage() {
  await serverLang();
  return (
    <SocialShell wide>
      <h1 className="dv-title mb-4 text-3xl">{tr('Chat')}</h1>
      <Suspense fallback={null}>
        <ChatApp />
      </Suspense>
    </SocialShell>
  );
}
