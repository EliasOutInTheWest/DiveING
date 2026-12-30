import { supabase } from '@/lib/supabase';
import { tr } from '@/lib/i18n';

// Posting without an account: rules for the name (used by the form and by the server) and the call itself.

export const GUEST_NAME_MAX = 30;
export const GUEST_MAX_PHOTOS = 5;
const RESERVED = /^(admin|administrator|moderator|mod|support|diveing|staff|team|unknown)$/i;

// Empty = "Guest". Otherwise 2 to 30 characters, no links, no @
export function cleanGuestName(raw: string | null | undefined): { name: string } | { error: string } {
  const name = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) return { name: tr('Guest') };
  if (name.length < 2 || name.length > GUEST_NAME_MAX) return { error: tr('The name needs 2 to {GUESTNAMEMAX} characters.', { GUESTNAMEMAX: GUEST_NAME_MAX }) };
  if (/[@<>]|https?:|www\.|\.(com|net|org|io)\b/i.test(name)) return { error: tr('Please use a name without links or @.') };
  if (RESERVED.test(name)) return { error: tr('Please choose another name.') };
  return { name };
}

export type GuestKind = 'review' | 'spot' | 'media';

// Sends one post to the server. Returns the code that belongs to it.
export async function postAsGuest(kind: GuestKind, name: string, fields: Record<string, string | number | null | undefined | Blob>, code?: string): Promise<string> {
  const form = new FormData();
  form.set('kind', kind);
  form.set('guest', name);
  if (code) form.set('code', code);
  for (const [k, v] of Object.entries(fields)) {
    if (v === null || v === undefined || v === '') continue;
    if (v instanceof Blob) form.set(k, v, k);
    else form.set(k, String(v));
  }
  let res: Response;
  try {
    res = await fetch('/api/guest', { method: 'POST', body: form });
  } catch {
    throw new Error(tr('Network problem. Please check your connection and try again.'));
  }
  const j = (await res.json().catch(() => ({}))) as { code?: string; error?: string };
  if (!res.ok || !j.code) throw new Error(j.error ? tr(j.error) : tr('Could not send it. Please try again.'));
  return j.code;
}

// ---------- the codes of my guest posts, remembered in this browser ----------
export type GuestReceipt = { code: string; kind: GuestKind; title: string; at: number };
const KEY = 'dv-guest-posts';

export function readReceipts(): GuestReceipt[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((r) => typeof r?.code === 'string') : [];
  } catch {
    return [];
  }
}
export function addReceipt(r: Omit<GuestReceipt, 'at'>) {
  try {
    const list = readReceipts().filter((x) => x.code !== r.code);
    localStorage.setItem(KEY, JSON.stringify([{ ...r, at: Date.now() }, ...list].slice(0, 30)));
  } catch {
    // private mode: the code is still shown once
  }
}
export function dropReceipt(code: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(readReceipts().filter((x) => x.code !== code)));
  } catch {}
}

// asks the admins to connect all posts with this code to my account. Returns how many posts were found.
export async function requestConnect(code: string): Promise<number> {
  const { data, error } = await supabase.rpc('request_guest_connect', { p_code: code });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}
