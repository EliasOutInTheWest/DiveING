'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/social/Avatar';
import { supabase } from '@/lib/supabase';
import { locale, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

type Thread = { other_id: string; username: string; avatar_url: string | null; last_body: string; last_at: string; last_from_me: boolean; unread: number };
type Msg = { id: number; sender_id: string; body: string; created_at: string };
type Other = { id: string; username: string; avatar_url: string | null };

const when = (iso: string) => {
  const d = new Date(iso);
  const same = d.toDateString() === new Date().toDateString();
  return same ? d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
};

export default function ChatApp() {
  useLang();
  const { user, loading, isVerified } = useAuth();
  const withName = useSearchParams().get('with');
  const [threads, setThreads] = useState<Thread[]>([]);
  const [other, setOther] = useState<Other | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [blocked, setBlocked] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const uid = user?.id;

  const loadThreads = useCallback(async () => {
    const { data } = await supabase.rpc('chat_threads');
    setThreads((data ?? []) as Thread[]);
  }, []);

  const loadMsgs = useCallback(async (oid: string) => {
    const { data } = await supabase
      .from('messages')
      .select('id,sender_id,body,created_at')
      .or(`and(sender_id.eq.${oid},recipient_id.eq.${uid}),and(sender_id.eq.${uid},recipient_id.eq.${oid})`)
      .order('created_at', { ascending: false })
      .limit(200);
    setMsgs(((data ?? []) as Msg[]).reverse());
    await supabase.rpc('chat_mark_read', { p_other: oid });
  }, [uid]);

  // open a chat from ?with=username
  useEffect(() => {
    if (!withName || !uid) return;
    supabase.rpc('get_profile', { p_username: withName }).then(({ data }) => {
      const p = (data as { id: string; username: string; avatar_url: string | null }[] | null)?.[0];
      if (p) setOther({ id: p.id, username: p.username, avatar_url: p.avatar_url });
    });
  }, [withName, uid]);

  useEffect(() => {
    if (!uid) return;
    loadThreads();
    const t = setInterval(loadThreads, 20000);
    return () => clearInterval(t);
  }, [uid, loadThreads]);

  useEffect(() => {
    if (!other || !uid) return;
    setMsgs([]);
    setErr('');
    loadMsgs(other.id);
    supabase.rpc('is_blocked_by_me', { p_user: other.id }).then(({ data }) => setBlocked(data === true));
    const t = setInterval(() => {
      if (!document.hidden) loadMsgs(other.id);
    }, 4000);
    return () => clearInterval(t);
  }, [other, uid, loadMsgs]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [msgs.length, other]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !other) return;
    setText('');
    setErr('');
    const { error } = await supabase.from('messages').insert({ recipient_id: other.id, body });
    if (error) {
      setText(body);
      setErr(/row-level security/i.test(error.message) ? tr('This person can not receive messages from you.') : tr(error.message));
      return;
    }
    await loadMsgs(other.id);
    loadThreads();
  }

  async function toggleBlock() {
    if (!other) return;
    if (!blocked && !confirm(tr("Block @{username}? You will not see each other's messages.", { username: other.username }))) return;
    await supabase.rpc(blocked ? 'unblock_user' : 'block_user', { p_user: other.id });
    setBlocked(!blocked);
  }

  if (loading) return <p className="py-10 text-center text-sm text-gray-500">{tr('Loading…')}</p>;
  if (!user) return <p className="py-10 text-center text-sm text-gray-500">{tr('Please log in to chat.')}</p>;
  if (!isVerified) return <p className="py-10 text-center text-sm text-gray-500">{tr('Please confirm your email to use the chat.')}</p>;

  return (
    <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
      <aside className={other ? 'hidden sm:block' : ''}>
        <h2 className="mb-2 text-sm font-bold text-gray-500">{tr('Chats')}</h2>
        {threads.length === 0 ? (
          <p className="text-sm text-gray-500">{trx('No chats yet. Open a profile and tap “Message”, or <1>find divers</1>.', [<Link href="/people" className="text-sky-700 underline" />])}</p>
        ) : (
          <ul className="space-y-1">
            {threads.map((t) => (
              <li key={t.other_id}>
                <button onClick={() => setOther({ id: t.other_id, username: t.username, avatar_url: t.avatar_url })} className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-gray-100 ${other?.id === t.other_id ? 'bg-gray-100' : ''}`}>
                  <Avatar name={t.username} path={t.avatar_url} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-gray-900">@{t.username}</span>
                    <span className="block truncate text-xs text-gray-500">{t.last_from_me ? tr('You: ') : ''}{t.last_body}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1 text-[10px] text-gray-500">
                    {when(t.last_at)}
                    {t.unread > 0 && <span className="rounded-full bg-sky-600 px-1.5 py-0.5 font-bold text-white">{t.unread}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className={!other ? 'hidden sm:block' : ''}>
        {!other ? (
          <p className="py-10 text-center text-sm text-gray-500">{tr('Pick a chat on the left.')}</p>
        ) : (
          <div className="flex h-[70vh] flex-col rounded-2xl border border-gray-200">
            <header className="flex items-center gap-2 border-b border-gray-200 px-3 py-2">
              <button onClick={() => setOther(null)} className="sm:hidden" aria-label={tr('Back')}>←</button>
              <Avatar name={other.username} path={other.avatar_url} size={32} />
              <Link href={`/u/${other.username}`} className="text-sm font-semibold text-gray-900 hover:underline">@{other.username}</Link>
              <button onClick={toggleBlock} className="ml-auto text-xs text-gray-500 hover:text-red-600">{blocked ? tr('Unblock') : tr('Block')}</button>
            </header>
            <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
              {msgs.length === 0 && <p className="py-6 text-center text-xs text-gray-500">{tr('Say hi 👋')}</p>}
              {msgs.map((m) => {
                const mine = m.sender_id === uid;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm ${mine ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-900'}`}>
                      {m.body}
                      <div className={`mt-0.5 text-[10px] ${mine ? 'text-white/90' : 'text-gray-500'}`}>{when(m.created_at)}</div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottom} />
            </div>
            {err && <p role="alert" className="px-3 text-xs text-red-600">{err}</p>}
            <form onSubmit={send} className="flex gap-2 border-t border-gray-200 p-2">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={blocked ? tr('You blocked this person') : tr('Write a message…')} disabled={blocked} className="min-w-0 flex-1 rounded-full border border-gray-300 px-3.5 py-2 text-sm" />
              <button disabled={!text.trim() || blocked} className="rounded-full bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{tr('Send')}</button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
