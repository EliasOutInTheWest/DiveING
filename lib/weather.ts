// Types and helpers for the live conditions card (data: Open-Meteo.com, CC BY 4.0)

export type Day = {
  date: string; // "2026-12-06" (local date at the spot)
  code: number | null;
  tmax: number | null;
  tmin: number | null;
  rain_prob: number | null;
  rain_sum: number | null;
  wind_max: number | null; // km/h
  gust_max: number | null;
  wind_dir: number | null;
  sunrise: string | null;
  sunset: string | null;
  uv_max: number | null;
  wave_max: number | null; // m (null when no sea nearby)
  wave_period_max: number | null;
  swell_max: number | null;
};

import type { Tide } from '@/lib/tide';
import type { Current } from '@/lib/current';
import { isWaterSport } from '@/lib/activities';

export type WeatherData = {
  place: { elevation: number | null; timezone: string; utc_offset_seconds: number };
  now: {
    time: string; // local time at the spot, "2026-12-06T09:00"
    is_day: boolean;
    temp: number | null; // °C
    feels: number | null;
    code: number | null;
    cloud: number | null; // %
    precip: number | null; // mm in the last hour
    wind: number | null; // km/h
    gust: number | null;
    wind_dir: number | null; // ° the wind comes FROM
  };
  today: { sunrise: string | null; sunset: string | null; uv_max: number | null; rain_prob_max: number | null; rain_sum: number | null };
  days: Day[]; // today + the next 6 days
  hours: { time: string; temp: number | null; code: number | null; rain_prob: number | null; wind: number | null; gust: number | null; wave: number | null }[];
  sea: {
    wave_height: number | null; // m
    wave_period: number | null; // s
    wave_dir: number | null;
    swell_height: number | null;
    swell_period: number | null;
    wind_wave_height: number | null;
    sst: number | null; // sea surface temperature °C
    distance_km: number;
  } | null;
  by_sea?: boolean | null; // false: a lake or pool inland, null: not known
  current: Current | null; // ocean current speed and direction (only near the sea)
  tide: Tide | null; // water level, highs and lows (only near the sea)
  fetched_at: string;
};

export type Units = 'metric' | 'imperial';

export const fmtTemp = (c: number | null, u: Units) => (c === null ? '–' : u === 'metric' ? `${Math.round(c)}°C` : `${Math.round((c * 9) / 5 + 32)}°F`);
export const fmtSpeed = (kmh: number | null, u: Units) => (kmh === null ? '–' : u === 'metric' ? `${Math.round(kmh)} km/h` : `${Math.round(kmh * 0.621371)} mph`);
export const fmtLen = (m: number | null, u: Units) => (m === null ? '–' : u === 'metric' ? `${m.toFixed(1)} m` : `${(m * 3.28084).toFixed(1)} ft`);
export const fmtRain = (mm: number | null, u: Units) => (mm === null ? '–' : u === 'metric' ? `${mm.toFixed(1)} mm` : `${(mm / 25.4).toFixed(2)} in`);

const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const compass = (deg: number | null) => (deg === null ? '–' : DIRS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16]);

// Beaufort scale: a plain description of the wind
const BEAUFORT: [number, string][] = [
  [1, 'Calm'], [5, 'Light air'], [11, 'Light breeze'], [19, 'Gentle breeze'], [28, 'Moderate breeze'],
  [38, 'Fresh breeze'], [49, 'Strong breeze'], [61, 'Near gale'], [74, 'Gale'], [88, 'Strong gale'], [102, 'Storm'],
];
export function windWord(kmh: number | null): string {
  if (kmh === null) return '';
  for (const [max, label] of BEAUFORT) if (kmh < max) return label;
  return 'Violent storm';
}

// How high are the waves? (rough sea-state words, Douglas scale)
export function seaWord(h: number | null): string {
  if (h === null) return '';
  if (h < 0.1) return 'Calm (glassy)';
  if (h < 0.5) return 'Calm (rippled)';
  if (h < 1.25) return 'Slight';
  if (h < 2.5) return 'Moderate';
  if (h < 4) return 'Rough';
  return 'Very rough';
}

export function weatherLook(code: number | null, isDay = true): { emoji: string; text: string } {
  if (code === null) return { emoji: '·', text: '' };
  if (code === 0) return isDay ? { emoji: '☀️', text: 'Clear sky' } : { emoji: '🌙', text: 'Clear night' };
  if (code === 1) return isDay ? { emoji: '🌤️', text: 'Mostly clear' } : { emoji: '🌙', text: 'Mostly clear' };
  if (code === 2) return { emoji: '⛅', text: 'Partly cloudy' };
  if (code === 3) return { emoji: '☁️', text: 'Overcast' };
  if (code === 45 || code === 48) return { emoji: '🌫️', text: 'Fog' };
  if (code >= 51 && code <= 57) return { emoji: '🌦️', text: 'Drizzle' };
  if (code >= 61 && code <= 67) return { emoji: '🌧️', text: 'Rain' };
  if (code >= 71 && code <= 77) return { emoji: '🌨️', text: 'Snow' };
  if (code >= 80 && code <= 82) return { emoji: '🌦️', text: 'Showers' };
  if (code === 85 || code === 86) return { emoji: '🌨️', text: 'Snow showers' };
  if (code >= 95) return { emoji: '⛈️', text: 'Thunderstorm' };
  return { emoji: '·', text: '' };
}

export const hhmm = (iso: string | null) => (iso && iso.length >= 16 ? iso.slice(11, 16) : '–');

// ---- a rough "how are the conditions for this activity" guide (not a safety forecast) ----
export type Level = 'good' | 'fair' | 'poor';
export type Verdict = { level: Level; label: string; reasons: string[] };

const rank: Record<Level, number> = { good: 0, fair: 1, poor: 2 };

type Inputs = { wind: number; gust: number; wave: number | null; rainProb: number; thunder: boolean; temp: number | null; current?: number | null };

// wind (km/h) and waves (m): from when it is only okay, from when it is rough
const WATER_LIMITS: Record<string, [number, number, number, number]> = {
  paddling: [15, 25, 0.3, 0.7],
  rowing: [12, 20, 0.2, 0.5],
  snorkeling: [15, 25, 0.3, 0.7],
  swimming: [18, 28, 0.4, 0.8],
};
// currents (knots): most people swim about 1 knot for a short time
const SWIMMERS = ['swimming', 'snorkeling'];
const COURTS = ['tennis', 'volleyball', 'tabletennis', 'basketball', 'skateboarding'];

function judge(activity: string, x: Inputs, u: Units = 'metric'): Verdict {
  const reasons: string[] = [];
  let worst: Level = 'good';
  const bump = (l: Level, why: string) => {
    if (l !== 'good') reasons.push(why);
    if (rank[l] > rank[worst]) worst = l;
  };
  const water = isWaterSport(activity);
  const court = COURTS.includes(activity);
  const snow = activity === 'skiing' || activity === 'iceskating';

  if (x.thunder) bump('poor', 'Thunderstorm risk');

  if (activity === 'surfing') {
    // here waves are wanted
    if (x.wave !== null) bump(x.wave < 0.4 || x.wave > 3.5 ? 'poor' : x.wave < 0.7 || x.wave > 2.5 ? 'fair' : 'good', x.wave < 0.7 ? `Small waves ${fmtLen(x.wave, u)}` : `Big waves ${fmtLen(x.wave, u)}`);
    bump(x.wind > 40 ? 'poor' : x.wind > 25 ? 'fair' : 'good', `Windy (${fmtSpeed(x.wind, u)})`);
  } else if (activity === 'sailing') {
    bump(x.wind > 45 || x.gust > 60 ? 'poor' : x.wind > 32 || x.wind < 8 ? 'fair' : 'good', x.wind < 8 ? `Little wind (${fmtSpeed(x.wind, u)})` : `Strong wind (${fmtSpeed(x.wind, u)})`);
    if (x.wave !== null) bump(x.wave > 2 ? 'poor' : x.wave > 1.2 ? 'fair' : 'good', `Waves ${fmtLen(x.wave, u)}`);
  } else if (water) {
    const [windFair, windPoor, waveFair, wavePoor] = WATER_LIMITS[activity] ?? [20, 30, 0.5, 1.0];
    bump(x.wind > windPoor ? 'poor' : x.wind > windFair ? 'fair' : 'good', `Windy (${fmtSpeed(x.wind, u)})`);
    if (x.wave !== null) bump(x.wave > wavePoor ? 'poor' : x.wave > waveFair ? 'fair' : 'good', `Waves ${fmtLen(x.wave, u)}`);
    if (x.gust > windPoor + 15) bump('poor', `Strong gusts (${fmtSpeed(x.gust, u)})`);
    if (x.rainProb > 70) bump('fair', `Rain likely (${x.rainProb}%)`);
  } else {
    bump(x.gust > (court ? 45 : 60) ? 'poor' : x.gust > (court ? 28 : 40) ? 'fair' : 'good', `Gusty (${fmtSpeed(x.gust, u)})`);
    const rainPoor = activity === 'climbing' || activity === 'biking' || court ? 40 : 60;
    bump(x.rainProb > rainPoor ? 'poor' : x.rainProb > 30 ? 'fair' : 'good', `Rain likely (${x.rainProb}%)`);
  }

  if (water && x.current != null) {
    const [fair, poor] = SWIMMERS.includes(activity) ? [0.5, 1] : [1, 2];
    bump(x.current >= poor ? 'poor' : x.current >= fair ? 'fair' : 'good', `${x.current >= poor ? 'Strong current' : 'Current'} (${x.current.toFixed(1)} kn)`);
  }

  const t = x.temp;
  if (t !== null) {
    if (t > 35 || t < (snow ? -20 : -10)) bump('poor', t > 35 ? 'Extreme heat' : 'Extreme cold');
    else if (snow && t > 6) bump('fair', 'Warm, the snow or ice may be soft');
    else if (!water && !snow && (t > 30 || t < 0)) bump('fair', t > 30 ? 'Hot' : 'Freezing');
  }

  const label = worst === 'good' ? (water && activity !== 'surfing' && activity !== 'sailing' ? 'Calm and good' : 'Good conditions') : worst === 'fair' ? 'Okay, check details' : water ? 'Rough' : 'Poor conditions';
  return { level: worst, label, reasons };
}

// right now (and the next 6 hours)
export function assess(activity: string, d: WeatherData, u: Units = 'metric'): Verdict {
  const wind = d.now.wind ?? 0;
  const next6 = d.hours.slice(0, 6);
  return judge(activity, {
    wind,
    gust: d.now.gust ?? wind,
    wave: d.sea?.wave_height ?? null,
    rainProb: Math.max(0, ...next6.map((h) => h.rain_prob ?? 0)),
    thunder: (d.now.code ?? 0) >= 95 || next6.some((h) => (h.code ?? 0) >= 95),
    temp: d.now.temp,
    current: d.current?.kn ?? null,
  }, u);
}

// a whole day, judged by its worst values
export function assessDay(activity: string, day: Day, u: Units = 'metric'): Verdict {
  const wind = day.wind_max ?? 0;
  return judge(activity, {
    wind,
    gust: day.gust_max ?? wind,
    wave: day.wave_max,
    rainProb: day.rain_prob ?? 0,
    thunder: (day.code ?? 0) >= 95,
    temp: day.tmax,
  }, u);
}

// the best day of the week for this activity (calmest wind and waves), or null if nothing is good enough
export function bestDay(activity: string, days: Day[]): number | null {
  let best = -1;
  let bestScore = Infinity;
  days.forEach((d, i) => {
    const v = assessDay(activity, d);
    if (v.level === 'poor') return;
    const calm = activity === 'surfing' || activity === 'sailing' ? 0 : (d.wind_max ?? 0) + (d.wave_max ?? 0) * 25;
    const score = rank[v.level] * 100 + calm + (d.rain_prob ?? 0) / 4;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best >= 0 ? best : null;
}

export function dayName(date: string, i: number): string {
  if (i === 0) return 'Today';
  if (i === 1) return 'Tomorrow';
  const d = new Date(date + 'T12:00:00');
  return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.getDate()}`;
}
