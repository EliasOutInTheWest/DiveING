import type { Metadata } from 'next';
import { Suspense } from 'react';
import ChatApp from '@/components/chat/ChatApp';
import SocialShell from '@/components/social/SocialShell';

export const metadata: Metadata = { title: 'Chat – DiveING' };

export default function ChatPage() {
  return (
    <SocialShell wide>
      <h1 className="dv-title mb-4 text-3xl">Chat</h1>
      <Suspense fallback={null}>
        <ChatApp />
      </Suspense>
    </SocialShell>
  );
}
