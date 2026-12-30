'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import { checkProgress } from '@/lib/progress';
import { useDirtyFlag } from '@/components/DirtyContext';
import { certLabel } from '@/lib/certs';
import { clearDraft, loadDraft, saveDraft } from '@/lib/drafts';
import { postAsGuest } from '@/lib/guest';
import type { RatingInfo } from '@/lib/types';
import Stars from '@/components/Stars';
import Heart from '@/components/Heart';
import Avatar from '@/components/social/Avatar';
import PostAs, { AuthDialog } from '@/components/guest/PostAs';
import { dec, locale, tr, trn } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Author = { username: string; cert_level: string | null; avatar_url?: string | null };

type Row = {
  id: string;
  user_id: string | null; // null = written by a guest
  rating: number;
  body: string | null;
  created_at: string;
  status?: string; // 'pending' = waits for an admin
  guest_name?: string | null;
  profiles: Author | Author[] | null;
};

type Review = Omit<Row, 'profiles'> & { username: string | null; cert: string | null; avatar: string | null };

type Props = {
  kind: 'spot' | 'school';
  targetId: string;
  targetName?: string;
  info?: RatingInfo;
  onChanged: () => void; // tells the map to refresh the average rating
};

type Draft = { rating: number; body: string };

export default function ReviewsSection({ kind, targetId, targetName = tr('this place'), info, onChanged }: Props) {
  useLang();
  const { user, isAdmin, isVerified, schoolIds, guestPosts, postsWait } = useAuth();
  const uid = user?.id;
  const draftKey = `review:${kind}:${targetId}`;
  const column = kind === 'spot' ? 'spot_id' : 'school_id';

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [asking, setAsking] = useState(false); // the "account or guest?" window
  const [loginOpen, setLoginOpen] = useState(false);

  const [likes, setLikes] = useState<Record<string, number>>({});
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [popped, setPopped] = useState('');
  const [sort, setSort] = useState<'top' | 'new'>('new');

  const mine = uid ? reviews.find((r) => r.user_id === uid) : undefined;
  const isOwnSchoolStaff = kind === 'school' && schoolIds.includes(targetId);
  const canReview = (isVerified || guestPosts) && !isOwnSchoolStaff;

  useDirtyFlag(
    'review',
    showForm && (rating !== (mine?.rating ?? 0) || body !== (mine?.body ?? ''))
  );

  const load = useCallback(async () => {
    const query = (columns: string) =>
      supabase.from('reviews').select(columns).eq(column, targetId).order('created_at', { ascending: false }).limit(100);
    let { data, error: err } = await query('id,user_id,rating,body,created_at,status,guest_name,profiles!reviews_user_id_fkey(username,cert_level,avatar_url)');
    // database without the approval update: load the old columns
    if (err) ({ data, error: err } = await query('id,user_id,rating,body,created_at,profiles!reviews_user_id_fkey(username,cert_level)'));
    if (err) {
      console.error('reviews error:', err.message);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as unknown as Row[];
    setReviews(
      rows.map(({ profiles, ...r }) => {
        const author = Array.isArray(profiles) ? profiles[0] : profiles;
        return { ...r, username: author?.username ?? null, cert: author?.cert_level ?? null, avatar: author?.avatar_url ?? null };
      })
    );
    setLoading(false);

    // likes: numbers for everybody, and which ones are mine
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return;
    const [countRes, mineRes] = await Promise.all([
      supabase.rpc('review_like_counts', kind === 'spot' ? { p_spot: targetId } : { p_school: targetId }),
      uid ? supabase.from('review_likes').select('review_id').eq('user_id', uid).in('review_id', ids) : Promise.resolve({ data: null }),
    ]);
    const map: Record<string, number> = {};
    ((countRes.data as { review_id: string; like_count: number }[] | null) ?? []).forEach((c) => {
      map[c.review_id] = Number(c.like_count);
    });
    setLikes(map);
    setLiked(new Set(((mineRes.data as { review_id: string }[] | null) ?? []).map((m) => m.review_id)));
  }, [column, targetId, kind, uid]);

  useEffect(() => {
    load();
  }, [load]);

  // came back from the confirmation email: the text is still there
  useEffect(() => {
    if (!uid || !isVerified) return;
    const d = loadDraft<Draft>(draftKey);
    if (!d) return;
    setRating(d.rating);
    setBody(d.body);
    setNote(tr('This is the review you started. Post it when you are ready.'));
    setShowForm(true);
  }, [uid, isVerified, draftKey]);

  const sorted = useMemo(
    () => (sort === 'new' ? reviews : [...reviews].sort((a, b) => (likes[b.id] ?? 0) - (likes[a.id] ?? 0))),
    [reviews, likes, sort]
  );

  function openForm() {
    setRating(mine?.rating ?? 0);
    setBody(mine?.body ?? '');
    setError('');
    setNote('');
    setShowForm(true);
  }

  async function submit() {
    if (rating < 1) {
      setError(tr('Please choose 1 to 5 stars.'));
      return;
    }
    if (!uid || !isVerified) {
      saveDraft(draftKey, { rating, body }); // not lost while the person makes an account
      setError('');
      setAsking(true);
      return;
    }
    setAsking(false);
    setSaving(true);
    setError('');
    const payload = { rating, body: body.trim() || null };
    const { error: err } = mine
      ? await supabase.from('reviews').update(payload).eq('id', mine.id)
      : await supabase.from('reviews').insert({ ...payload, [column]: targetId });
    setSaving(false);
    if (err) {
      console.error('review error:', err.message);
      setError(
        err.code === '42501'
          ? tr('You are not allowed to review this.')
          : err.code === '23505'
            ? tr('You already reviewed this.')
            : tr(err.message)
      );
      return;
    }
    clearDraft(draftKey);
    setAsking(false);
    setShowForm(false);
    setNote(postsWait ? tr('Thank you! An admin checks your review, then everyone can see it.') : '');
    if (!mine) void checkProgress(); // XP + achievements for a new review
    await load();
    onChanged();
  }

  async function remove(r: Review) {
    if (!window.confirm(tr('Delete this review?'))) return;
    const { error: err } = await supabase.from('reviews').delete().eq('id', r.id);
    if (err) {
      setError(tr(err.message));
      return;
    }
    await load();
    onChanged();
  }

  async function toggleLike(r: Review) {
    if (!uid || !isVerified) {
      if (uid) setError(tr('Please confirm your email to like reviews.'));
      else setLoginOpen(true);
      return;
    }
    const was = liked.has(r.id);
    // show the change right away, then save it
    setLiked((prev) => {
      const next = new Set(prev);
      if (was) next.delete(r.id);
      else next.add(r.id);
      return next;
    });
    setLikes((prev) => ({ ...prev, [r.id]: Math.max(0, (prev[r.id] ?? 0) + (was ? -1 : 1)) }));
    setPopped(was ? '' : r.id);
    const { error: err } = was
      ? await supabase.from('review_likes').delete().eq('review_id', r.id).eq('user_id', uid)
      : await supabase.from('review_likes').insert({ review_id: r.id });
    if (err && err.code !== '23505') {
      console.error('review like error:', err.message);
      await load(); // go back to what is really saved
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-semibold text-gray-700">{tr('Reviews')}</div>
        {guestPosts && reviews.length > 2 && (
          <div className="flex gap-1 rounded-full bg-gray-100 p-0.5 text-xs font-semibold" role="group" aria-label={tr('Order of the reviews')}>
            {([['new', tr('Newest')], ['top', tr('Most liked')]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={sort === v} onClick={() => setSort(v)} className={`rounded-full px-2.5 py-1 ${sort === v ? 'bg-sky-600 text-white' : 'text-gray-600'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {info && info.count > 0 ? (
        <div className="mt-1 flex items-center gap-2 text-sm">
          <Stars value={info.avg} />
          <span className="font-medium">{dec(info.avg)}</span>
          <span className="text-gray-500">
            {trn('· {n} review', '· {n} reviews', info.count)}
          </span>
        </div>
      ) : (
        <p className="mt-1 text-sm text-gray-400">{tr('No reviews yet.')}</p>
      )}

      {canReview ? (
        showForm ? (
          <div className="mt-3 space-y-2 rounded bg-gray-50 p-3 text-sm">
            {note && <p className="font-medium text-sky-800">{note}</p>}
            <div className="flex items-center gap-2">
              <span className="text-gray-700">{tr('Your rating')}</span>
              <Stars value={rating} onChange={setRating} size="text-2xl" />
            </div>
            <textarea
              rows={4}
              maxLength={1000}
              placeholder={tr('What was it like? (optional)')}
              className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <p className="text-xs text-gray-500">
              {tr('Be fair and helpful. Reviews are public{x}.{x2}', { x: postsWait ? tr(' after an admin has checked them') : '', x2: mine && postsWait && mine.status !== 'pending' ? tr(' A changed review is hidden until it is checked again.') : '' })}
            </p>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                onClick={submit}
                disabled={saving}
                className="rounded bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {saving ? tr('Saving…') : mine ? tr('Save changes') : tr('Post review')}
              </button>
              <button
                onClick={() => {
                  clearDraft(draftKey);
                  setNote('');
                  setShowForm(false);
                }}
                disabled={saving}
                className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-white disabled:opacity-50"
              >
                {tr('Cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={openForm}
            className="mt-3 rounded border border-sky-600 px-3 py-1.5 text-sm font-medium text-sky-700 hover:bg-sky-50"
          >
            {mine ? tr('Edit your review') : tr('+ Write a review')}
          </button>
        )
      ) : (
        <p className="mt-2 text-xs text-gray-400">
          {!user
            ? tr('Log in to write a review.')
            : isOwnSchoolStaff
              ? tr('Staff cannot review their own school.')
              : tr('Please confirm your email to write a review.')}
        </p>
      )}

      {!showForm && note && (
        <p role="status" className="mt-2 text-sm font-medium text-green-700">
          {note}
        </p>
      )}
      {!showForm && error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      {loading ? (
        <p className="mt-3 text-sm text-gray-400">{tr('Loading…')}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {sorted.map((r) => {
            const name = r.username ?? r.guest_name ?? tr('unknown');
            const waits = r.status === 'pending';
            const n = likes[r.id] ?? 0;
            return (
              <li key={r.id} className="flex gap-3 border-t border-gray-100 pt-3 text-sm">
                <Avatar name={name} path={r.avatar} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {r.username ? (
                      <Link href={`/u/${r.username}`} className="break-all font-semibold hover:underline">
                        {r.username}
                      </Link>
                    ) : (
                      <span className="break-words font-semibold">{name}</span>
                    )}
                    {!r.user_id && name !== 'Guest' && <span className="dv-guest">{tr('Guest')}</span>}
                    {r.cert && <span className="text-xs text-gray-500">{certLabel(r.cert)}</span>}
                    {waits && <span className="dv-wait">{tr('Waiting for approval')}</span>}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <Stars value={r.rating} />
                    <span className="text-xs text-gray-500">{new Date(r.created_at).toLocaleDateString(locale())}</span>
                  </div>
                  {r.body && <p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{r.body}</p>}
                  <div className="-ml-2 mt-1 flex items-center gap-1">
                    {guestPosts && !waits && (
                      <button
                        type="button"
                        onClick={() => toggleLike(r)}
                        aria-pressed={liked.has(r.id)}
                        aria-label={liked.has(r.id) ? tr('Remove like from the review by {name}', { name }) : tr('Like the review by {name}', { name })}
                        data-pop={popped === r.id}
                        className="dv-like"
                      >
                        <Heart size={18} />
                        {n > 0 ? n : tr('Like')}
                      </button>
                    )}
                    {((uid && r.user_id === uid) || isAdmin) && (
                      <button type="button" onClick={() => remove(r)} className="min-h-8 rounded-full px-2.5 text-xs text-red-600 hover:underline">
                        {tr('Delete')}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {asking && (
        <PostAs
          kind="review"
          title={targetName}
          returnTo={`/map?${kind}=${targetId}`}
          savedNote={tr('Your review is saved in this browser until you come back.')}
          onGuest={(name) => postAsGuest('review', name, { place_kind: kind, place_id: targetId, rating, body: body.trim() })}
          onAccount={submit}
          onClose={() => {
            clearDraft(draftKey);
            setAsking(false);
          }}
          onDone={() => {
            clearDraft(draftKey);
            setAsking(false);
            setShowForm(false);
            setRating(0);
            setBody('');
          }}
        />
      )}
      {loginOpen && <AuthDialog title={tr('Join to like reviews')} returnTo={`/map?${kind}=${targetId}`} onClose={() => setLoginOpen(false)} />}
    </div>
  );
}
