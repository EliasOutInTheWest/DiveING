// Keeps something half-written in this browser, for example a review while you create an account.
const PREFIX = 'dv-draft:';
const MAX_AGE = 14 * 24 * 3600 * 1000;

export function saveDraft(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {}
}
export function loadDraft<T>(key: string): T | null {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as { at: number; value: T } | null;
    if (!d || Date.now() - d.at > MAX_AGE) return null;
    return d.value;
  } catch {
    return null;
  }
}
export function clearDraft(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {}
}
