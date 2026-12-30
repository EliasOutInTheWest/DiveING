'use client';

import { useCallback, useEffect, useState } from 'react';
import { ago, announcePending, connectGuestPost, dismissConnect, KIND_LABEL, loadGuestPosts, type GuestPost } from '@/lib/moderation';
import { lower, tr } from '@/lib/i18n';
import { trx } from '@/lib/i18n/rich';
import { useLang } from '@/components/i18n/LangProvider';

// Posts of people without an account. With the code an admin can connect one to a profile.
export default function GuestPosts() {
  useLang();
  const [query, setQuery] = useState('');
  const [posts, setPosts] = useState<GuestPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (q: string) => {
    try {
      setPosts(await loadGuestPosts(q));
      setError('');
    } catch (e) {
      const m = e instanceof Error ? tr(e.message) : '';
      setError(/admin_guest_posts/.test(m) ? tr('Run database/update-all.sql in the Supabase SQL editor first.') : m);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const t = window.setTimeout(() => load(query), query ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, query]);

  const gone = (p: GuestPost) => {
    setPosts((l) => l.filter((x) => x.id !== p.id));
    announcePending();
  };

  return (
    <div className="p-4 text-sm">
      <p className="max-w-prose text-gray-600">
        {tr('Someone posted without an account and wants the post on their profile? Ask for the code (DV-…), check that it fits, and connect it.')}
      </p>
      <input type="search" placeholder={tr('Search by code, name or place')} className="mt-3 w-full max-w-sm rounded border border-gray-300 bg-white px-3 py-2 text-gray-900" value={query} onChange={(e) => setQuery(e.target.value)} />
      {error && <p role="alert" className="mt-3 text-red-600">{error}</p>}
      {loading ? (
        <p className="py-10 text-center text-gray-500">{tr('Loading…')}</p>
      ) : posts.length === 0 ? (
        !error && <p className="py-10 text-center text-gray-500">{query ? tr('No guest post fits this search.') : tr('No guest posts yet.')}</p>
      ) : (
        <ul className="mt-4 grid items-start gap-3 md:grid-cols-2">
          {posts.map((p) => (
            <Row key={`${p.kind}:${p.id}`} post={p} onGone={gone} onDismissed={() => load(query)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Row({ post, onGone, onDismissed }: { post: GuestPost; onGone: (p: GuestPost) => void; onDismissed: () => void }) {
  useLang();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function connect(username: string) {
    if (!username.trim()) return;
    if (!window.confirm(tr('Connect the post by “{guestname}” to the account {username}?', { guestname: post.guest_name, username: username.trim() }))) return;
    setBusy(true);
    setError('');
    try {
      await connectGuestPost(post, username);
      onGone(post);
    } catch (e) {
      setError(e instanceof Error ? tr(e.message) : tr('That did not work.'));
      setBusy(false);
    }
  }

  return (
    <li className="rounded-xl border border-gray-200 bg-gray-50 p-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <b className="select-all tracking-wide">{post.code}</b>
        {post.status === 'pending' && <span className="dv-wait">{tr('Waiting for approval')}</span>}
        <span className="ml-auto text-xs text-gray-500">{ago(post.created_at)}</span>
      </div>
      <p className="mt-1 break-words">
        <b>{post.guest_name}</b>, {lower(KIND_LABEL[post.kind])}: {post.title ?? tr('unknown place')}
      </p>
      {post.preview && <p className="mt-0.5 line-clamp-2 break-words text-gray-600">{post.preview}</p>}
      {post.requested_by && (
        <div className="dv-warn mt-2 flex flex-wrap items-center gap-2">
          <span className="flex-1">
            {trx('<1>{requestedby}</1> entered this code and wants it on the profile.', [<b />], { requestedby: post.requested_by })}
          </span>
          <button type="button" disabled={busy} onClick={() => connect(post.requested_by as string)} className="rounded-full bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700 disabled:opacity-60">
            {tr('Connect')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              dismissConnect(post).then(
                () => {
                  announcePending();
                  onDismissed();
                },
                (e: Error) => setError(tr(e.message))
              )
            }
            className="rounded-full border border-gray-300 px-3 py-1.5 font-semibold hover:bg-gray-100"
          >
            {tr('No')}
          </button>
        </div>
      )}
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void connect(name);
        }}
      >
        <input type="text" placeholder={tr('Username of the account')} aria-label={tr('Username of the account')} className="min-w-0 flex-1 rounded border border-gray-300 bg-white px-2.5 py-1.5 text-gray-900" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={busy || !name.trim()} className="rounded-full border border-gray-300 px-4 py-1.5 font-semibold hover:bg-gray-100 disabled:opacity-50">
          {busy ? tr('Connecting…') : tr('Connect')}
        </button>
      </form>
      {error && <p role="alert" className="mt-1.5 text-xs text-red-600">{error}</p>}
    </li>
  );
}
