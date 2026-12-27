import { NextResponse } from 'next/server';
import { adminClient, userFromRequest } from '@/lib/server/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const PHOTOS = 'spot-photos';
const VIDEOS = 'spot-videos';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = { id: string; type: string; storage_path: string; poster_path: string | null };
// "folder/abc.webp" -> "folder/abc_t.webp" (the small preview picture of a photo)
const thumbOf = (path: string) => path.replace(/(\.[A-Za-z0-9]+)$/, '_t$1');

// POST { kind: 'spot' | 'school', id }: an ADMIN deletes a spot or a school / shop / provider.
// For a spot, the photos and videos in the storage are deleted too (the posts, reviews, likes and routes
// go with it automatically in the database).
export async function POST(req: Request) {
  try {
    const user = await userFromRequest(req);
    if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 });

    const admin = adminClient();
    const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!isAdmin) return NextResponse.json({ error: 'Only admins can delete this.' }, { status: 403 });

    const body = (await req.json().catch(() => null)) as { kind?: string; id?: string } | null;
    const kind = body?.kind;
    const id = body?.id ?? '';
    if ((kind !== 'spot' && kind !== 'school') || !UUID.test(id)) {
      return NextResponse.json({ error: 'Wrong request.' }, { status: 400 });
    }

    if (kind === 'spot') {
      // remove the files of all posts on this spot first
      for (let round = 0; round < 50; round++) {
        const { data, error } = await admin
          .from('media')
          .select('id,type,storage_path,poster_path')
          .eq('spot_id', id)
          .limit(200);
        if (error) throw new Error(error.message);
        const rows = (data ?? []) as Row[];
        if (rows.length === 0) break;

        const photoFiles: string[] = [];
        const videoFiles: string[] = [];
        for (const m of rows) {
          if (m.type === 'video') {
            videoFiles.push(m.storage_path);
            if (m.poster_path) photoFiles.push(m.poster_path);
          } else {
            photoFiles.push(m.storage_path, thumbOf(m.storage_path));
          }
        }
        const safe = (p: string) => !!p && !p.includes('..') && !p.startsWith('/');
        for (const [bucket, paths] of [[PHOTOS, photoFiles.filter(safe)], [VIDEOS, videoFiles.filter(safe)]] as const) {
          if (paths.length === 0) continue;
          const { error: rmErr } = await admin.storage.from(bucket).remove(paths);
          if (rmErr) throw new Error(rmErr.message);
        }
        // pictures of guests that were never approved are in their own closed bucket
        const waiting = photoFiles.filter((p) => safe(p) && p.startsWith('guest/'));
        if (waiting.length > 0) await admin.storage.from('guest-uploads').remove(waiting);
        const { error: delErr } = await admin.from('media').delete().in('id', rows.map((m) => m.id));
        if (delErr) throw new Error(delErr.message);
      }
    }

    const { data: gone, error } = await admin
      .from(kind === 'spot' ? 'spots' : 'schools')
      .delete()
      .eq('id', id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!gone || gone.length === 0) return NextResponse.json({ error: 'Not found. Maybe it is already deleted.' }, { status: 404 });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('admin delete error:', e);
    return NextResponse.json({ error: 'Could not delete it. Please try again.' }, { status: 500 });
  }
}
