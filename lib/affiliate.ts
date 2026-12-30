import { later } from '@/lib/i18n';

// Amazon affiliate links: every Amazon product link gets YOUR tracking id (NEXT_PUBLIC_AMAZON_TAG).
const TAG = process.env.NEXT_PUBLIC_AMAZON_TAG ?? '';
const AMAZON = /(^|\.)amazon\.(com|ca|de|co\.uk|fr|it|es|nl|se|pl|com\.au|co\.jp|in|com\.mx|com\.br|ae|sa|sg|com\.tr|eg|be)$/i;

export type LinkInfo = { href: string; amazon: boolean; tagged: boolean; short: boolean };

export function safeUrl(raw: string | null): URL | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u : null;
  } catch {
    return null;
  }
}

export function affiliate(raw: string | null): LinkInfo | null {
  const u = safeUrl(raw);
  if (!u) return null;
  const host = u.hostname.toLowerCase();
  if (/^(amzn\.to|a\.co|amzn\.eu)$/.test(host)) return { href: u.toString(), amazon: true, tagged: false, short: true };
  if (AMAZON.test(host)) {
    if (TAG) u.searchParams.set('tag', TAG);
    else u.searchParams.delete('tag');
    return { href: u.toString(), amazon: true, tagged: !!TAG, short: false };
  }
  return { href: u.toString(), amazon: false, tagged: false, short: false };
}

export const AFFILIATE_NOTE = later('As an Amazon Associate, DiveING earns from qualifying purchases. It costs you nothing extra.');
