'use client';

import Glyph from '@/components/Glyph';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import PlusPrompt from '@/components/billing/PlusPrompt';
import { mediaThumbUrl, mediaUrl, removeMediaFiles, formatDuration } from '@/lib/photos';
import MediaPicker from '@/components/MediaPicker';
import { locale, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Row = {
  id: string;
  user_id: string | null; // null = from a guest
  type: string;
  storage_path: string;
  poster_path: string | null;
  duration_s: number | null;
  caption: string | null;
  created_at: string;
  is_private?: boolean;
  status?: string; // 'pending' = waits for an admin
  guest_name?: string | null;
  profiles: { username: string } | { username: string }[] | null;
};

type Photo = Omit<Row, 'profiles'> & { username: string | null };

export default function PhotoSection({ spotId, spotName }: { spotId: string; spotName?: string }) {
  useLang();
  const { user, isAdmin, isVerified, canPostMedia, guestPosts } = useAuth();
  const canUpload = (isVerified && canPostMedia) || isAdmin; // free: 10 uploads a month, DiveING Plus: unlimited
  const uid = user?.id;

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [open, setOpen] = useState<Photo | null>(null);

  const load = useCallback(async () => {
    // older databases miss the newest columns: then try again with fewer, so the pictures still show
    let data: unknown = null;
    let err: { message: string } | null = null;
    for (const extra of [',is_private,status,guest_name', ',is_private', '']) {
      const res = await supabase
        .from('media')
        .select(`id,user_id,type,storage_path,poster_path,duration_s,caption,created_at${extra},profiles!media_user_id_fkey(username)`)
        .eq('spot_id', spotId)
        .order('created_at', { ascending: false });
      data = res.data;
      err = res.error;
      if (!err) break;
      console.error('photos error:', err.message);
    }
    if (err) {
      setError(tr('The photos could not be loaded: {message}', { message: tr(err.message) }));
      setLoading(false);
      return;
    }
    // pictures of guests are not in the public folder until an admin approves them (admins see them in the admin menu)
    const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.user_id || r.status !== 'pending');
    setPhotos(
      rows.map((r) => ({
        id: r.id,
        user_id: r.user_id,
        type: r.type,
        storage_path: r.storage_path,
        poster_path: r.poster_path,
        duration_s: r.duration_s,
        caption: r.caption,
        created_at: r.created_at,
        is_private: r.is_private ?? false,
        status: r.status,
        guest_name: r.guest_name,
        username: Array.isArray(r.profiles) ? (r.profiles[0]?.username ?? null) : (r.profiles?.username ?? null),
      }))
    );
    setLoading(false);

    // likes: numbers for everybody, and which ones are mine
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return;
    const countRes = await supabase.rpc('media_like_counts', { p_spot: spotId });
    const map: Record<string, number> = {};
    ((countRes.data as { media_id: string; like_count: number }[] | null) ?? []).forEach((c) => {
      map[c.media_id] = Number(c.like_count);
    });
    setCounts(map);

    if (uid) {
      const { data: mine } = await supabase
        .from('media_likes')
        .select('media_id')
        .eq('user_id', uid)
        .in('media_id', ids);
      setLikedIds(new Set(((mine as { media_id: string }[] | null) ?? []).map((m) => m.media_id)));
    } else {
      setLikedIds(new Set());
    }
  }, [spotId, uid]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleLike(p: Photo) {
    if (!uid || !isVerified) return;
    const liked = likedIds.has(p.id);
    // show the change right away, then save it
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (liked) next.delete(p.id);
      else next.add(p.id);
      return next;
    });
    setCounts((prev) => ({ ...prev, [p.id]: Math.max(0, (prev[p.id] ?? 0) + (liked ? -1 : 1)) }));

    const { error: err } = liked
      ? await supabase.from('media_likes').delete().eq('media_id', p.id).eq('user_id', uid)
      : await supabase.from('media_likes').insert({ media_id: p.id });
    if (err) {
      console.error('like error:', err.message);
      await load(); // go back to what is really saved
    }
  }

  async function togglePrivate(p: Photo) {
    const next = !p.is_private;
    const { error: err } = await supabase.from('media').update({ is_private: next }).eq('id', p.id);
    if (err) {
      setError(tr(err.message));
      return;
    }
    setPhotos((l) => l.map((x) => (x.id === p.id ? { ...x, is_private: next } : x)));
    setOpen({ ...p, is_private: next });
  }

  async function remove(p: Photo) {
    if (!window.confirm(p.type === 'video' ? tr('Delete this video?') : tr('Delete this photo?'))) return;
    const { error: dbErr } = await supabase.from('media').delete().eq('id', p.id);
    if (dbErr) {
      setError(tr(dbErr.message));
      return;
    }
    await removeMediaFiles(p);
    setOpen(null);
    await load();
  }

  async function report(p: Photo) {
    const reason = window.prompt(tr('Why are you reporting this post? (optional)'));
    if (reason === null) return;
    const { error: err } = await supabase
      .from('media_reports')
      .insert({ media_id: p.id, reason: reason.trim() || null });
    if (err) {
      window.alert(err.code === '23505' ? tr('You already reported this post.') : tr(err.message));
      return;
    }
    window.alert(tr('Thank you. An admin will take a look.'));
  }

  return (
    <div>
      <div className="text-[13px] font-semibold text-gray-700">{tr('Photos and videos')}</div>

      {loading ? (
        <p className="mt-1 text-sm text-gray-400">{tr('Loading…')}</p>
      ) : photos.length === 0 ? (
        <p className="mt-1 text-sm text-gray-400">{tr('No photos or videos yet.')}</p>
      ) : (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {photos.map((p) => (
            <button
              key={p.id}
              onClick={() => setOpen(p)}
              className="relative aspect-square overflow-hidden rounded bg-gray-100"
            >
              {mediaThumbUrl(p) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mediaThumbUrl(p) ?? ''}
                  alt={p.caption ?? tr('Dive photo')}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-gray-800 text-white">▶</span>
              )}
              {p.is_private && <span className="absolute left-1 top-0.5 text-[11px] drop-shadow" title={tr('Private')}><Glyph name="lock" size={14} width={2.4} /></span>}
              {p.status === 'pending' && !p.is_private && <span className="dv-wait absolute bottom-1 left-1 right-1 justify-center !px-1">{tr('Waiting')}</span>}
              {p.type === 'video' && (
                <span className="absolute right-1 top-0.5 text-[11px] font-medium text-white drop-shadow">
                  ▶ {formatDuration(p.duration_s)}
                </span>
              )}
              {(counts[p.id] ?? 0) > 0 && (
                <span className="absolute bottom-0.5 left-1 text-[11px] font-medium text-white drop-shadow">
                  ♥ {counts[p.id]}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {canUpload || (guestPosts && (!user || !isVerified)) ? (
        <div className="mt-3">
          <MediaPicker spotId={spotId} spotName={spotName} onUploaded={() => void load()} />
        </div>
      ) : (
        user && isVerified ? (
          <PlusPrompt variant="inline" />
        ) : (
          <p className="mt-2 text-xs text-gray-400">
            {user ? tr('Please confirm your email to add photos or videos.') : tr('Log in to add photos or videos.')}
          </p>
        )
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

      {open && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/85 p-4"
          onClick={() => setOpen(null)}
        >
          <div className="flex max-h-full max-w-3xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
            {open.type === 'video' ? (
              <video
                src={mediaUrl(open)}
                poster={mediaThumbUrl(open) ?? undefined}
                controls
                autoPlay
                playsInline
                loop
                className="max-h-[75vh] max-w-full rounded bg-black"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl(open)}
                alt={open.caption ?? tr('Dive photo')}
                className="max-h-[75vh] max-w-full rounded object-contain"
              />
            )}
            <div className="mt-3 text-center text-sm text-white">
              {open.caption && <div className="mb-1">{open.caption}</div>}
              <div className="text-xs text-gray-300">
                {tr('by {username} · {x}', { username: open.username ?? (open.guest_name ? `${open.guest_name}${open.guest_name === 'Guest' ? '' : tr(' (guest)')}` : tr('unknown')), x: new Date(open.created_at).toLocaleDateString(locale()) })}
              </div>
              {open.status === 'pending' && !open.is_private && <div className="mt-2"><span className="dv-wait">{tr('Waiting for approval, only you and admins see it')}</span></div>}
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => toggleLike(open)}
                disabled={!isVerified}
                title={isVerified ? undefined : tr('Log in and confirm your email to like')}
                aria-pressed={likedIds.has(open.id)}
                className={`rounded border px-3 py-1.5 text-sm font-medium disabled:opacity-60 ${
                  likedIds.has(open.id)
                    ? 'border-red-500 bg-red-500 text-white'
                    : 'border-gray-300 text-white hover:bg-white/10'
                }`}
              >
                {likedIds.has(open.id) ? '♥' : '♡'} {counts[open.id] ?? 0}
              </button>
              {!!user && open.user_id === user.id && (
                <button
                  onClick={() => togglePrivate(open)}
                  className="rounded border border-gray-300 px-3 py-1.5 text-sm text-white hover:bg-white/10"
                >
                  {open.is_private ? tr('Private: make public') : tr('Public: make private')}
                </button>
              )}
              {((!!user && open.user_id === user.id) || isAdmin) && (
                <button
                  onClick={() => remove(open)}
                  className="rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
                >
                  {tr('Delete')}
                </button>
              )}
              {isVerified && open.user_id !== user?.id && (
                <button
                  onClick={() => report(open)}
                  className="rounded border border-gray-300 px-3 py-1.5 text-sm text-white hover:bg-white/10"
                >
                  {tr('Report')}
                </button>
              )}
              <button
                onClick={() => setOpen(null)}
                className="rounded border border-gray-300 px-3 py-1.5 text-sm text-white hover:bg-white/10"
              >
                {tr('Close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
