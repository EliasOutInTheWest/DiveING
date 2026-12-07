import { NextResponse } from 'next/server';
import { adminClient, userFromRequest } from '@/lib/server/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST { kind: 'spot' | 'school', id, lng, lat }: an ADMIN moves a spot or a school / shop / provider to a new place.
export async function POST(req: Request) {
  try {
    const user = await userFromRequest(req);
    if (!user) return NextResponse.json({ error: 'Please log in first.' }, { status: 401 });

    const admin = adminClient();
    const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!isAdmin) return NextResponse.json({ error: 'Only admins can move this.' }, { status: 403 });

    const body = (await req.json().catch(() => null)) as
      | { kind?: string; id?: string; lng?: number; lat?: number }
      | null;
    const kind = body?.kind;
    const id = body?.id ?? '';
    const lng = Number(body?.lng);
    const lat = Number(body?.lat);
    if (
      (kind !== 'spot' && kind !== 'school') ||
      !UUID.test(id) ||
      !Number.isFinite(lng) || !Number.isFinite(lat) ||
      lng < -180 || lng > 180 || lat < -90 || lat > 90
    ) {
      return NextResponse.json({ error: 'Wrong request.' }, { status: 400 });
    }

    // lat / lng are generated from "location", so we write the location
    const { data, error } = await admin
      .from(kind === 'spot' ? 'spots' : 'schools')
      .update({ location: `POINT(${lng} ${lat})` })
      .eq('id', id)
      .select('id,lat,lng');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

    return NextResponse.json({ ok: true, lat: data[0].lat, lng: data[0].lng });
  } catch (e) {
    console.error('admin move error:', e);
    return NextResponse.json({ error: 'Could not move it. Please try again.' }, { status: 500 });
  }
}
