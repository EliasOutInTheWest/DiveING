// Places from OpenStreetMap (courts, fields, pools, campsites ...), shown on the map next to our own spots.
// Loaded live in squares through the free Overpass API: by our server (app/api/places, cached for a week) or, when the
// server gets no answer, directly by the browser. Nothing of this is stored in our database.
// Data (c) OpenStreetMap contributors, ODbL.

export type Place = {
  id: string; // "way/123", for the link to OpenStreetMap
  a: string; // activity
  n: string | null; // name, courts mostly have none
  x: number; // longitude
  y: number; // latitude
  c: number; // how many courts / fields are together here
  t: PlaceInfo;
};
export type PlaceInfo = {
  surface?: string;
  lit?: string;
  covered?: string;
  access?: string;
  fee?: string;
  hours?: string;
  web?: string;
  text?: string;
  beach?: string;
  holes?: string;
  pickle?: string; // tennis: 'yes' = pickleball too, 'only' = only pickleball
  ele?: string;
  pool?: string; // a pool or a hall: no sea around it
};

export const PLACE_ZOOM = 11; // size of the squares (about 13 km in Victoria)

export const OVERPASS = (process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']);

// OSM value of "sport" -> our activity
const SPORT: Record<string, string> = {
  tennis: 'tennis',
  pickleball: 'tennis', // many courts have the lines for both
  volleyball: 'volleyball',
  beachvolleyball: 'volleyball',
  basketball: 'basketball',
  streetball: 'basketball',
  soccer: 'soccer',
  futsal: 'soccer',
  baseball: 'baseball',
  softball: 'baseball',
  table_tennis: 'tabletennis',
  golf: 'golf',
  skateboard: 'skateboarding',
  ice_skating: 'iceskating',
  ice_hockey: 'iceskating',
  swimming: 'swimming',
  surfing: 'surfing',
  sailing: 'sailing',
  running: 'running',
  athletics: 'running',
  equestrian: 'riding',
  skiing: 'skiing',
  snowboard: 'skiing',
  climbing: 'climbing',
  canoe: 'paddling',
  kayak: 'paddling',
  rowing: 'rowing',
  snorkeling: 'snorkeling',
  scuba_diving: 'diving',
  mtb: 'biking',
  bmx: 'biking',
};
const LEISURE: Record<string, string> = {
  golf_course: 'golf',
  ice_rink: 'iceskating',
  swimming_area: 'swimming',
  horse_riding: 'riding',
  fishing: 'fishing',
  marina: 'sailing',
};
const OTHER: [string, string, string][] = [
  ['tourism', 'camp_site', 'camping'],
  ['tourism', 'caravan_site', 'camping'],
  ['tourism', 'viewpoint', 'hiking'],
  ['waterway', 'waterfall', 'hiking'],
  ['highway', 'trailhead', 'hiking'],
  ['landuse', 'winter_sports', 'skiing'],
];

// ---------- squares ----------
export const tileX = (lng: number) => Math.floor(((lng + 180) / 360) * 2 ** PLACE_ZOOM);
export const tileY = (lat: number) => {
  const r = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** PLACE_ZOOM);
};
function box(x: number, y: number): string {
  const n = 2 ** PLACE_ZOOM;
  const lon = (t: number) => (t / n) * 360 - 180;
  const lat = (t: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * t) / n))) * 180) / Math.PI;
  return [lat(y + 1), lon(x), lat(y), lon(x + 1)].map((v) => v.toFixed(6)).join(','); // south, west, north, east
}

export function placeQuery(x: number, y: number): string {
  const b = box(x, y);
  const any = (o: Record<string, string>) => Object.keys(o).join('|');
  const parts = [
    `nwr["sport"~"(^|;) ?(${any(SPORT)}) ?(;|$)"](${b});`,
    `nwr["leisure"~"^(${any(LEISURE)})$"](${b});`,
    ...OTHER.map(([k, v]) => `nwr["${k}"="${v}"](${b});`),
  ];
  return `[out:json][timeout:25];(${parts.join('')});out center tags 5000;`;
}

// ---------- answer -> places ----------
type Tags = Record<string, string>;
export type OsmElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Tags };

function activitiesOf(t: Tags): string[] {
  const out = new Set<string>();
  (t.sport ?? '').split(';').forEach((s) => {
    const a = SPORT[s.trim()];
    if (a) out.add(a);
  });
  const l = LEISURE[t.leisure ?? ''];
  if (l) out.add(l);
  for (const [k, v, a] of OTHER) if (t[k] === v) out.add(a);
  return [...out];
}

function skip(t: Tags): boolean {
  return (
    !!t.shop ||
    !!t.office ||
    !!t.golf || // single holes and greens
    !!t.disc_golf ||
    /^(private|no)$/.test(t.access ?? '') ||
    t.disused === 'yes' ||
    t.abandoned === 'yes' ||
    // garden pools
    (t.leisure === 'swimming_pool' && !t.name && !/^(yes|public|permissive)$/.test(t.access ?? ''))
  );
}

function info(t: Tags): PlaceInfo {
  const o: PlaceInfo = {};
  const put = (k: keyof PlaceInfo, v: string | undefined, max = 120) => {
    if (v) o[k] = v.slice(0, max);
  };
  put('surface', t.surface, 40);
  put('lit', t.lit, 20);
  put('covered', t.indoor === 'yes' || t.covered === 'yes' || t.building ? 'yes' : undefined);
  put('access', t.access, 30);
  put('fee', t.fee, 40);
  put('hours', t.opening_hours, 160);
  put('web', [t.website, t['contact:website'], t.url].find((u) => /^https?:\/\//i.test(u ?? '')), 300);
  put('text', t.description, 400);
  put('beach', /beachvolleyball/.test(t.sport ?? '') || t.surface === 'sand' ? 'yes' : undefined);
  put('pool', t.leisure === 'swimming_pool' || t.leisure === 'sports_centre' || o.covered ? 'yes' : undefined);
  const sports = (t.sport ?? '').split(';').map((s) => s.trim());
  if (sports.includes('pickleball')) o.pickle = sports.includes('tennis') ? 'yes' : 'only';
  put('holes', /^\d+$/.test(t.holes ?? '') ? t.holes : undefined);
  put('ele', /^\d+(\.\d+)?$/.test(t.ele ?? '') ? t.ele : undefined);
  return o;
}

const NEAR = 0.0009; // about 100 m: courts closer than this are one place
const COURTS = new Set(['tennis', 'volleyball', 'basketball', 'soccer', 'baseball', 'tabletennis', 'swimming', 'skateboarding', 'iceskating', 'running', 'riding', 'golf', 'climbing']);

export function toPlaces(elements: OsmElement[]): Place[] {
  const byActivity = new Map<string, Place[]>();
  const courtsAt = new Set<Place>(); // places where at least one real court was counted
  for (const e of elements) {
    const t = e.tags ?? {};
    const y = e.lat ?? e.center?.lat;
    const x = e.lon ?? e.center?.lon;
    if (x == null || y == null || skip(t)) continue;
    const name = (t.name ?? '').trim().slice(0, 100) || null;
    for (const a of activitiesOf(t)) {
      // unnamed viewpoints and marinas are only noise
      if (!name && (a === 'hiking' || a === 'sailing' || a === 'camping')) continue;
      const list = byActivity.get(a) ?? [];
      byActivity.set(a, list);
      const place: Place = { id: `${e.type}/${e.id}`, a, n: name, x: Number(x.toFixed(5)), y: Number(y.toFixed(5)), c: 1, t: info(t) };
      const lngNear = NEAR / Math.max(0.2, Math.cos((y * Math.PI) / 180));
      const other = COURTS.has(a) ? list.find((p) => Math.abs(p.y - y) < NEAR && Math.abs(p.x - x) < lngNear && (!p.n || !name || p.n === name)) : undefined;
      if (!other) {
        list.push(place);
        if (t.leisure === 'pitch' || t.leisure === undefined) courtsAt.add(place);
        continue;
      }
      // several courts next to each other become one place (only courts are counted, not the club around them)
      if (t.leisure === 'pitch' || t.leisure === undefined) {
        other.c = courtsAt.has(other) ? other.c + 1 : 1;
        courtsAt.add(other);
      }
      if (!other.n && name) {
        other.n = name;
        other.id = place.id;
      }
      const pickle = other.t.pickle === place.t.pickle ? other.t.pickle : 'yes'; // tennis courts next to pickleball courts
      other.t = { ...place.t, ...other.t, pickle };
    }
  }
  return [...byActivity.values()].flat();
}

// stops after a while, or when the map moved on (older iPhones do not know AbortSignal.any)
function either(signal: AbortSignal | undefined, ms: number): AbortSignal {
  const own = new AbortController();
  const t = setTimeout(() => own.abort(), ms);
  (t as { unref?: () => void }).unref?.();
  signal?.addEventListener('abort', () => own.abort(), { once: true });
  return own.signal;
}

export async function askOverpass(x: number, y: number, signal: AbortSignal | undefined, perTry: number, headers: Record<string, string> = {}): Promise<Place[]> {
  let last = 'no answer';
  for (const url of OVERPASS) {
    if (signal?.aborted) throw new Error('stopped');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
        body: 'data=' + encodeURIComponent(placeQuery(x, y)),
        signal: either(signal, perTry),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { elements?: OsmElement[]; remark?: string };
      // a "remark" with an error means the answer is not complete
      if (json.remark && /error|timed out/i.test(json.remark)) throw new Error(json.remark.slice(0, 100));
      return toPlaces(json.elements ?? []);
    } catch (e) {
      last = `${new URL(url).host}: ${e instanceof Error ? e.message : 'error'}`;
    }
  }
  throw new Error(last);
}
