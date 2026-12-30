import { supabase } from '@/lib/supabase';
import { loadCopy, saveCopy } from '@/lib/offline';
import { tr } from '@/lib/i18n';

// Supabase returns at most 1000 rows per request. This loads a whole table page by page,
// so the map keeps working when you import thousands of spots.
// A copy is kept on the device: without internet the last saved copy is shown instead (fromCache = true).
const PAGE = 1000;

export async function fetchAll<T>(
  table: string,
  columns: string
): Promise<{ data: T[]; error: string | null; fromCache?: boolean }> {
  const rows: T[] = [];
  const cacheKey = `all:${table}:${columns}`;
  for (let from = 0; ; from += PAGE) {
    let res;
    try {
      res = await supabase
        .from(table)
        .select(columns)
        .order('id') // a fixed order, so no row is skipped or repeated between pages
        .range(from, from + PAGE - 1);
    } catch (e) {
      res = { data: null, error: { message: e instanceof Error ? e.message : tr('Network problem. Please check your connection and try again.') } };
    }
    const { data, error } = res;
    if (error) {
      const copy = rows.length === 0 ? await loadCopy<T[]>(cacheKey) : null;
      if (copy) return { data: copy.value, error: null, fromCache: true };
      return { data: rows, error: error.message };
    }
    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  void saveCopy(cacheKey, rows);
  return { data: rows, error: null };
}
