import { NextResponse } from 'next/server';
import type { WeatherData } from '@/lib/weather';
import { computeTide, type Tide } from '@/lib/tide';
import { computeCurrent, type Current } from '@/lib/current';
import { isBySea, pointsAround } from '@/lib/seaLevel';

export const runtime = 'nodejs';

// Live conditions for a point. Data: Open-Meteo.com (CC BY 4.0).
// Coordinates are rounded to ~1 km so many visitors share one cached answer (15 minutes).
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const MARINE = 'https://marine-api.open-meteo.com/v1/marine';
const ELEVATION = 'https://api.open-meteo.com/v1/elevation';
const MAX_SEA_KM = 25; // waves further away than this are not shown (inland spots)

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

async function getJson(url: string, seconds = 900, wait = 8000) {
  const res = await fetch(url, { next: { revalidate: seconds }, signal: AbortSignal.timeout(wait) });
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const lat = Number(sp.get('lat'));
  const lng = Number(sp.get('lng'));
  if (!sp.get('lat') || !sp.get('lng') || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'lat and lng are needed.' }, { status: 400 });
  }
  const la = lat.toFixed(2);
  const lo = lng.toFixed(2);

  const forecastUrl =
    `${FORECAST}?latitude=${la}&longitude=${lo}&timezone=auto&forecast_days=7&wind_speed_unit=kmh` +
    `&current=temperature_2m,apparent_temperature,is_day,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m,wind_gusts_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant`;
  const marineUrl =
    `${MARINE}?latitude=${la}&longitude=${lo}&timezone=auto&forecast_days=7&past_days=1` +
    `&current=wave_height,wave_period,wave_direction,swell_wave_height,swell_wave_period,wind_wave_height,sea_surface_temperature` +
    `&hourly=wave_height,sea_level_height_msl,ocean_current_velocity,ocean_current_direction&daily=wave_height_max,wave_period_max,swell_wave_height_max`;

  // the ground does not move: this answer is kept for a month
  const around = pointsAround(Number(lat.toFixed(3)), Number(lng.toFixed(3)));
  const heightUrl = `${ELEVATION}?latitude=${around.map((p) => p.lat.toFixed(4)).join(',')}&longitude=${around.map((p) => p.lng.toFixed(4)).join(',')}`;

  const [f, m, h] = await Promise.allSettled([getJson(forecastUrl), getJson(marineUrl), getJson(heightUrl, 30 * 24 * 3600, 5000)]);
  if (f.status !== 'fulfilled') {
    return NextResponse.json({ error: 'The weather service is not reachable right now.' }, { status: 502 });
  }
  const fj = f.value;
  const cur = fj.current ?? {};
  const hourly = fj.hourly ?? {};
  const daily = fj.daily ?? {};

  // sea state (only when a sea grid cell is close by)
  let sea: WeatherData['sea'] = null;
  const marineHours: Record<string, number | null> = {};
  let tide: Tide | null = null;
  let current: Current | null = null;
  const marineDays: Record<string, { wave: number | null; period: number | null; swell: number | null }> = {};
  if (m.status === 'fulfilled') {
    const mj = m.value;
    const mc = mj.current ?? {};
    const dist = km(lat, lng, num(mj.latitude) ?? lat, num(mj.longitude) ?? lng);
    if (num(mc.wave_height) !== null && dist <= MAX_SEA_KM) {
      sea = {
        wave_height: num(mc.wave_height),
        wave_period: num(mc.wave_period),
        wave_dir: num(mc.wave_direction),
        swell_height: num(mc.swell_wave_height),
        swell_period: num(mc.swell_wave_period),
        wind_wave_height: num(mc.wind_wave_height),
        sst: num(mc.sea_surface_temperature),
        distance_km: Math.round(dist),
      };
      try {
        tide = computeTide(mj.hourly?.time ?? [], (mj.hourly?.sea_level_height_msl ?? []).map(num), String(cur.time ?? ''));
      } catch {
        tide = null;
      }
      try {
        current = computeCurrent(mj.hourly?.time ?? [], (mj.hourly?.ocean_current_velocity ?? []).map(num), (mj.hourly?.ocean_current_direction ?? []).map(num), String(cur.time ?? ''));
      } catch {
        current = null;
      }
      (mj.hourly?.time ?? []).forEach((t: string, i: number) => (marineHours[t] = num(mj.hourly.wave_height?.[i])));
      (mj.daily?.time ?? []).forEach((t: string, i: number) => {
        marineDays[t] = { wave: num(mj.daily.wave_height_max?.[i]), period: num(mj.daily.wave_period_max?.[i]), swell: num(mj.daily.swell_wave_height_max?.[i]) };
      });
    }
  }

  // next 48 hours, starting with the current hour
  const times: string[] = hourly.time ?? [];
  const nowHour = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
  let start = times.findIndex((t) => t.slice(0, 13) >= nowHour);
  if (start < 0) start = 0;
  const hours: WeatherData['hours'] = times.slice(start, start + 48).map((t, k) => {
    const i = start + k;
    return {
      time: t,
      temp: num(hourly.temperature_2m?.[i]),
      code: num(hourly.weather_code?.[i]),
      rain_prob: num(hourly.precipitation_probability?.[i]),
      wind: num(hourly.wind_speed_10m?.[i]),
      gust: num(hourly.wind_gusts_10m?.[i]),
      wave: marineHours[t] ?? null,
    };
  });

  const days: WeatherData['days'] = ((daily.time ?? []) as string[]).slice(0, 7).map((date, i) => ({
    date,
    code: num(daily.weather_code?.[i]),
    tmax: num(daily.temperature_2m_max?.[i]),
    tmin: num(daily.temperature_2m_min?.[i]),
    rain_prob: num(daily.precipitation_probability_max?.[i]),
    rain_sum: num(daily.precipitation_sum?.[i]),
    wind_max: num(daily.wind_speed_10m_max?.[i]),
    gust_max: num(daily.wind_gusts_10m_max?.[i]),
    wind_dir: num(daily.wind_direction_10m_dominant?.[i]),
    sunrise: daily.sunrise?.[i] ?? null,
    sunset: daily.sunset?.[i] ?? null,
    uv_max: num(daily.uv_index_max?.[i]),
    wave_max: marineDays[date]?.wave ?? null,
    wave_period_max: marineDays[date]?.period ?? null,
    swell_max: marineDays[date]?.swell ?? null,
  }));

  const data: WeatherData = {
    place: { elevation: num(fj.elevation), timezone: String(fj.timezone ?? ''), utc_offset_seconds: num(fj.utc_offset_seconds) ?? 0 },
    now: {
      time: String(cur.time ?? ''),
      is_day: cur.is_day !== 0,
      temp: num(cur.temperature_2m),
      feels: num(cur.apparent_temperature),
      code: num(cur.weather_code),
      cloud: num(cur.cloud_cover),
      precip: num(cur.precipitation),
      wind: num(cur.wind_speed_10m),
      gust: num(cur.wind_gusts_10m),
      wind_dir: num(cur.wind_direction_10m),
    },
    today: {
      sunrise: daily.sunrise?.[0] ?? null,
      sunset: daily.sunset?.[0] ?? null,
      uv_max: num(daily.uv_index_max?.[0]),
      rain_prob_max: num(daily.precipitation_probability_max?.[0]),
      rain_sum: num(daily.precipitation_sum?.[0]),
    },
    days,
    hours,
    by_sea: h.status === 'fulfilled' ? isBySea(h.value.elevation) : null,
    sea,
    current,
    tide,
    fetched_at: new Date().toISOString(),
  };

  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
  });
}
