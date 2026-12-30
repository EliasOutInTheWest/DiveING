import { supabase } from '@/lib/supabase';
import { PHOTO_BUCKET, removeMediaFiles, thumbPath, type MediaRef } from '@/lib/photos';
import { liveMap, locale, tr, trn } from '@/lib/i18n';

// What admins do with posts that wait (needs database/25-approval-guests-review-likes.sql)

export const GUEST_BUCKET = 'guest-uploads'; // closed, only admins can look inside

export type QueueKind = 'review' | 'spot' | 'media';
export type QueueItem = {
  kind: QueueKind;
  id: string;
  created_at: string;
  user_id: string | null;
  username: string | null;
  guest_name: string | null;
  place_kind: 'spot' | 'school';
  place_id: string;
  place_name: string;
  activity: string | null;
  data: {
    rating?: number;
    body?: string | null;
    description?: string | null;
    level?: string | null;
    max_depth_m?: number | null;
    best_season?: string | null;
    country_code?: string | null;
    lat?: number;
    lng?: number;
    type?: string;
    storage_path?: string;
    poster_path?: string | null;
    duration_s?: number | null;
    caption?: string | null;
  };
};

export type GuestPost = {
  kind: QueueKind;
  id: string;
  code: string;
  guest_name: string;
  title: string | null;
  preview: string | null;
  status: string;
  created_at: string;
  requested_by: string | null;
  storage_path: string | null;
};

const fail = (e: { message: string } | null) => {
  if (e) throw new Error(e.message);
};

export const announcePending = () => window.dispatchEvent(new Event('dv-pending'));

const isGuestFile = (path: string | null | undefined): path is string => !!path && path.startsWith('guest/');

// copies a photo and its small version to another place
async function copyPhoto(fromBucket: string, from: string, to: string) {
  for (const [a, b] of [[from, to], [thumbPath(from), thumbPath(to)]]) {
    const file = await supabase.storage.from(fromBucket).download(a);
    if (file.error || !file.data) throw new Error(tr('The picture could not be read: {message}', { message: file.error?.message ?? 'empty' }));
    const up = await supabase.storage.from(PHOTO_BUCKET).upload(b, file.data, { contentType: file.data.type || (b.endsWith('.webp') ? 'image/webp' : 'image/jpeg'), cacheControl: '31536000' });
    if (up.error && !/exists|duplicate/i.test(up.error.message)) throw new Error(tr('The picture could not be published: {message}', { message: up.error.message }));
  }
}

export async function loadQueue(): Promise<QueueItem[]> {
  const { data, error } = await supabase.rpc('admin_queue', { p_limit: 200 });
  fail(error);
  return (data as QueueItem[] | null) ?? [];
}

// addresses for pictures of guests (they work for one hour)
export async function signGuestPictures(items: QueueItem[]): Promise<Record<string, string>> {
  const paths = items.map((i) => i.data.storage_path).filter(isGuestFile);
  if (paths.length === 0) return {};
  const { data } = await supabase.storage.from(GUEST_BUCKET).createSignedUrls(paths, 3600);
  const map: Record<string, string> = {};
  (data ?? []).forEach((d) => {
    if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
  });
  return map;
}

export async function approve(item: QueueItem) {
  const path = item.data.storage_path;
  if (item.kind === 'media' && isGuestFile(path)) await copyPhoto(GUEST_BUCKET, path, path);
  const { error } = await supabase.rpc('admin_moderate', { p_kind: item.kind, p_id: item.id, p_approve: true });
  fail(error);
  if (item.kind === 'media' && isGuestFile(path)) await supabase.storage.from(GUEST_BUCKET).remove([path, thumbPath(path)]);
}

export async function decline(item: QueueItem, note: string) {
  const { data, error } = await supabase.rpc('admin_moderate', { p_kind: item.kind, p_id: item.id, p_approve: false, p_note: note.trim() || null });
  fail(error);
  // the entry is gone, now the files that belonged to it
  for (const f of ((data as { files?: MediaRef[] } | null)?.files ?? [])) {
    if (isGuestFile(f.storage_path)) await supabase.storage.from(GUEST_BUCKET).remove([f.storage_path, thumbPath(f.storage_path)]);
    await removeMediaFiles(f);
  }
}

export async function loadGuestPosts(query: string): Promise<GuestPost[]> {
  const { data, error } = await supabase.rpc('admin_guest_posts', { p_query: query });
  fail(error);
  return (data as GuestPost[] | null) ?? [];
}

// makes a guest post the post of an account
export async function connectGuestPost(p: GuestPost, username: string) {
  let path: string | null = null;
  const from = p.status === 'pending' ? GUEST_BUCKET : PHOTO_BUCKET;
  if (p.kind === 'media' && isGuestFile(p.storage_path)) {
    // the file moves into the folder of the account, so its owner can delete it later
    const { data } = await supabase.from('profiles').select('id').ilike('username', username.trim().replace(/[\\%_]/g, '\\$&')).maybeSingle();
    if (!data) throw new Error(tr('There is no account with this username.'));
    path = `${(data as { id: string }).id}/${p.storage_path.slice('guest/'.length)}`;
    await copyPhoto(from, p.storage_path, path);
  }
  const { error } = await supabase.rpc('admin_connect_guest', { p_kind: p.kind, p_id: p.id, p_username: username, p_path: path });
  fail(error);
  if (path && p.storage_path) await supabase.storage.from(from).remove([p.storage_path, thumbPath(p.storage_path)]);
}

export async function dismissConnect(p: GuestPost) {
  const { error } = await supabase.rpc('admin_dismiss_connect', { p_kind: p.kind, p_id: p.id });
  fail(error);
}

export const KIND_LABEL: Record<QueueKind, string> = liveMap({ review: 'Review', spot: 'New spot', media: 'Photo or video' });

export function ago(iso: string): string {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return tr('just now');
  if (min < 60) return tr('{min} min ago', { min });
  if (min < 60 * 24) return tr('{h} h ago', { h: Math.round(min / 60) });
  const days = Math.round(min / 1440);
  return days < 14 ? trn('{n} day ago', '{n} days ago', days) : new Date(iso).toLocaleDateString(locale());
}
