import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { adminClient } from '@/lib/server/admin';
import { cleanGuestName } from '@/lib/guest';
import { ACTIVITY_VALUES } from '@/lib/activities';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST (form data): a review, a spot or a photo from somebody WITHOUT an account.
// Everything arrives as "pending" and is only visible to admins until one of them approves it.
// This route is the only way in: the database does not accept anything from visitors directly.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^DV-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
const DAY_LIMIT = 20; // posts per address in 24 hours
const MINUTE_LIMIT = 8;
const SITE_DAY_LIMIT = 400; // all guests together, so nobody can flood the admins
const MAX_FULL = 3_500_000;
const MAX_THUMB = 400_000;

class Refuse extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // without 0, 1, I, O
  const part = () => Array.from(randomBytes(4), (b) => letters[b % letters.length]).join('');
  return `DV-${part()}-${part()}`;
}

const text = (form: FormData, key: string, max: number) => {
  const v = form.get(key);
  if (typeof v !== 'string') return null;
  const t = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  if (t.length > max) throw new Refuse(`This text is too long (max. ${max} characters).`);
  return t || null;
};

// a real picture? Looks at the first bytes, not at what the browser says
async function picture(form: FormData, key: string, max: number) {
  const f = form.get(key);
  if (!(f instanceof Blob) || f.size === 0) throw new Refuse('The picture is missing.');
  if (f.size > max) throw new Refuse('This picture is too large.');
  const bytes = Buffer.from(await f.arrayBuffer());
  const webp = bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP';
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!webp && !jpg) throw new Refuse('Please use a JPG, PNG or WebP picture.');
  return { bytes, ext: webp ? 'webp' : 'jpg', type: webp ? 'image/webp' : 'image/jpeg' };
}

export async function POST(req: Request) {
  try {
    let db: ReturnType<typeof adminClient>;
    try {
      db = adminClient();
    } catch {
      throw new Refuse('Posting without an account is not set up on this server yet. Please create an account.', 503);
    }
    const form = await req.formData().catch(() => null);
    if (!form) throw new Refuse('Wrong request.');
    if (form.get('homepage')) throw new Refuse('Wrong request.'); // hidden field, only robots fill it in

    const kind = form.get('kind');
    if (kind !== 'review' && kind !== 'spot' && kind !== 'media') throw new Refuse('Wrong request.');

    // ---------- the name ----------
    const checked = cleanGuestName(text(form, 'guest', 60));
    if ('error' in checked) throw new Refuse(checked.error);
    const guest = checked.name;
    if (guest !== 'Guest') {
      const { data: free } = await db.rpc('username_available', { wanted_name: guest });
      if (free === false) throw new Refuse('This name belongs to an account. Log in to use it, or choose another name.', 409);
    }

    // ---------- limits ----------
    const ip = (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local').trim();
    const ipHash = createHash('sha256').update(`${ip}|${process.env.SUPABASE_SERVICE_ROLE_KEY}`).digest('hex').slice(0, 32);
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const count = async (from: string, mine: boolean) => {
      let q = db.from('guest_posts').select('id', { count: 'exact', head: true }).gte('created_at', from);
      if (mine) q = q.eq('ip_hash', ipHash);
      const { count: n, error } = await q;
      if (error) throw new Error(error.message || 'guest_posts is missing, run 25-approval-guests-review-likes.sql');
      return n ?? 0;
    };
    const [day, minute, site] = await Promise.all([count(since(864e5), true), count(since(6e4), true), count(since(864e5), false)]);
    if (minute >= MINUTE_LIMIT) throw new Refuse('That was a lot at once. Please wait a minute.', 429);
    if (day >= DAY_LIMIT) throw new Refuse('You have reached the daily limit for posts without an account. Please create an account or come back tomorrow.', 429);
    if (site >= SITE_DAY_LIMIT) throw new Refuse('Too many guest posts today. Please create an account or try again tomorrow.', 429);

    // several pictures in one go share one code
    let code = newCode();
    const wanted = text(form, 'code', 20);
    if (wanted && CODE.test(wanted)) {
      const { data } = await db.from('guest_posts').select('id').eq('code', wanted).eq('ip_hash', ipHash).gte('created_at', since(36e5)).limit(1);
      if (data && data.length > 0) code = wanted;
    }

    const id = randomUUID();
    const base = { id, guest_name: guest, status: 'pending' };

    const mustExist = async (table: 'spots' | 'schools', target: string | null) => {
      if (!target || !UUID.test(target)) throw new Refuse('Wrong request.');
      let q = db.from(table).select('id').eq('id', target);
      if (table === 'spots') q = q.eq('status', 'approved');
      const { data } = await q.maybeSingle();
      if (!data) throw new Refuse('This place does not exist any more.', 404);
      return target;
    };

    if (kind === 'review') {
      const place = text(form, 'place_kind', 10);
      if (place !== 'spot' && place !== 'school') throw new Refuse('Wrong request.');
      const target = await mustExist(place === 'spot' ? 'spots' : 'schools', text(form, 'place_id', 40));
      const rating = Number(form.get('rating'));
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Refuse('Please choose 1 to 5 stars.');
      const { error } = await db.from('reviews').insert({ ...base, rating, body: text(form, 'body', 1000), [place === 'spot' ? 'spot_id' : 'school_id']: target });
      if (error) throw new Error(error.message);
    } else if (kind === 'spot') {
      const name = text(form, 'name', 120);
      if (!name || name.length < 2) throw new Refuse('Name is required.');
      const activity = text(form, 'activity', 20) ?? '';
      if (!ACTIVITY_VALUES.includes(activity)) throw new Refuse('Please choose an activity.');
      const lng = Number(form.get('lng'));
      const lat = Number(form.get('lat'));
      if (!form.get('lng') || !form.get('lat') || !(Math.abs(lng) <= 180) || !(Math.abs(lat) <= 90)) throw new Refuse('Please place the pin on the map.');
      const level = text(form, 'level', 20);
      const depth = text(form, 'max_depth_m', 6);
      const country = text(form, 'country_code', 2);
      if (level && !['beginner', 'intermediate', 'advanced'].includes(level)) throw new Refuse('Wrong level.');
      if (depth && (!/^\d{1,4}$/.test(depth) || activity !== 'diving')) throw new Refuse('Max depth must be a whole number.');
      if (country && !/^[A-Z]{2}$/.test(country)) throw new Refuse('Wrong country.');
      const { error } = await db.from('spots').insert({
        ...base,
        name,
        activity,
        description: text(form, 'description', 2000),
        best_season: text(form, 'best_season', 100),
        location: `POINT(${lng} ${lat})`,
        ...(level ? { level } : {}),
        ...(depth ? { max_depth_m: Number(depth) } : {}),
        ...(country ? { country_code: country } : {}),
      });
      if (error) throw new Error(error.message);
    } else {
      const spot = await mustExist('spots', text(form, 'spot_id', 40));
      const caption = text(form, 'caption', 200);
      const full = await picture(form, 'full', MAX_FULL);
      const thumb = await picture(form, 'thumb', MAX_THUMB);
      if (full.ext !== thumb.ext) throw new Refuse('Wrong request.');
      const bucket = db.storage.from('guest-uploads'); // closed bucket, an admin publishes the picture
      const path = `guest/${id}.${full.ext}`;
      const small = `guest/${id}_t.${thumb.ext}`;
      const up = await Promise.all([
        bucket.upload(path, full.bytes, { contentType: full.type, cacheControl: '31536000' }),
        bucket.upload(small, thumb.bytes, { contentType: thumb.type, cacheControl: '31536000' }),
      ]);
      const failed = up.find((u) => u.error)?.error;
      const { error } = failed ? { error: failed } : await db.from('media').insert({ ...base, spot_id: spot, type: 'image', storage_path: path, caption });
      if (error) {
        await bucket.remove([path, small]);
        throw new Error(error.message);
      }
    }

    const { error: logError } = await db.from('guest_posts').insert({ code, kind, target_id: id, guest_name: guest, ip_hash: ipHash });
    if (logError) {
      // without this entry nobody could find the post again, so take it back
      await db.from(kind === 'review' ? 'reviews' : kind === 'spot' ? 'spots' : 'media').delete().eq('id', id);
      throw new Error(logError.message);
    }
    // the address is only kept for the limits above
    await db.from('guest_posts').update({ ip_hash: null }).lt('created_at', since(2 * 864e5)).not('ip_hash', 'is', null);

    return NextResponse.json({ ok: true, code });
  } catch (e) {
    if (e instanceof Refuse) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('guest post error:', e);
    return NextResponse.json({ error: 'Could not send it. Please try again.' }, { status: 500 });
  }
}
