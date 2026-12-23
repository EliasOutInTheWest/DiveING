import maplibregl from 'maplibre-gl';

// Weather on the map: rain radar (RainViewer) and wind arrows with a forecast (Open-Meteo).

// ---- rain radar: latest picture of the rain radar as a transparent layer ----
export function startRain(map: maplibregl.Map): () => void {
  let stopped = false;
  const ID = 'dv-rain';
  (async () => {
    try {
      const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      const past = j?.radar?.past as { path: string }[] | undefined;
      const last = past?.[past.length - 1];
      if (!last || stopped) return;
      map.addSource(ID, {
        type: 'raster',
        tiles: [`${j.host}${last.path}/256/{z}/{x}/{y}/2/1_1.png`],
        tileSize: 256,
        maxzoom: 7,
        attribution: '<a href="https://www.rainviewer.com/" target="_blank" rel="noopener">RainViewer</a>',
      });
      map.addLayer({ id: ID, type: 'raster', source: ID, paint: { 'raster-opacity': 0.75 } });
    } catch (e) {
      console.error('rain radar:', e);
    }
  })();
  return () => {
    stopped = true;
    try {
      if (map.getLayer(ID)) map.removeLayer(ID);
      if (map.getSource(ID)) map.removeSource(ID);
    } catch {}
  };
}

// ---- wind: a grid of arrows over the visible map, with a forecast for the next 24 hours ----
type Pt = { lat: number; lng: number; speed: number[]; dir: number[] };

const COLS = 6;
const ROWS = 5;

function windColor(kmh: number) {
  return kmh < 12 ? '#22c55e' : kmh < 25 ? '#eab308' : kmh < 40 ? '#f97316' : '#ef4444';
}

export function startWind(map: maplibregl.Map, getHour: () => number, imperial: () => boolean) {
  let pts: Pt[] = [];
  let markers: maplibregl.Marker[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: AbortController | undefined;
  let stopped = false;

  function draw() {
    markers.forEach((m) => m.remove());
    markers = [];
    const h = Math.max(0, Math.min(24, getHour()));
    const imp = imperial();
    for (const p of pts) {
      const s = p.speed[h];
      const d = p.dir[h];
      if (typeof s !== 'number' || typeof d !== 'number') continue;
      const el = document.createElement('div');
      el.className = 'dv-wind';
      el.style.pointerEvents = 'none';
      const c = windColor(s);
      el.innerHTML =
        `<div class="dv-wind-arrow" style="transform:rotate(${Math.round(d + 180)}deg);color:${c}">➤</div>` +
        `<div class="dv-wind-num" style="color:${c}">${Math.round(imp ? s * 0.621371 : s)}</div>`;
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map));
    }
  }

  async function load() {
    if (stopped) return;
    if (map.getZoom() < 3) {
      pts = [];
      draw();
      return;
    }
    const b = map.getBounds();
    const w = b.getWest();
    const e = b.getEast();
    const s = Math.max(b.getSouth(), -80);
    const n = Math.min(b.getNorth(), 80);
    const lats: number[] = [];
    const lngs: number[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        lats.push(+(s + ((r + 0.5) / ROWS) * (n - s)).toFixed(2));
        lngs.push(+(w + ((c + 0.5) / COLS) * (e - w)).toFixed(2));
      }
    }
    abort?.abort();
    abort = new AbortController();
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lats.join(',')}&longitude=${lngs.join(',')}` +
        `&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh&forecast_hours=25&timezone=GMT`;
      const res = await fetch(url, { signal: abort.signal });
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      const arr = Array.isArray(j) ? j : [j];
      pts = arr.map((o, i) => ({ lat: lats[i], lng: lngs[i], speed: o?.hourly?.wind_speed_10m ?? [], dir: o?.hourly?.wind_direction_10m ?? [] }));
      if (!stopped) draw();
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') console.error('wind layer:', err);
    }
  }

  const onMove = () => {
    clearTimeout(timer);
    timer = setTimeout(load, 700);
  };
  map.on('moveend', onMove);
  load();

  return {
    redraw: draw,
    stop() {
      stopped = true;
      clearTimeout(timer);
      abort?.abort();
      map.off('moveend', onMove);
      markers.forEach((m) => m.remove());
      markers = [];
    },
  };
}


// ---- ocean currents: a grid of arrows over the sea with a forecast for the next 24 hours (Open-Meteo marine model) ----
function currentColor(kn: number) {
  return kn < 0.5 ? '#16a34a' : kn < 1 ? '#ca8a04' : kn < 2 ? '#ea580c' : '#dc2626';
}

export function startCurrents(map: maplibregl.Map, getHour: () => number) {
  let pts: Pt[] = [];
  let markers: maplibregl.Marker[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abort: AbortController | undefined;
  let stopped = false;
  const COLS_C = 7;
  const ROWS_C = 6;

  function draw() {
    markers.forEach((m) => m.remove());
    markers = [];
    const h = Math.max(0, Math.min(24, getHour()));
    for (const p of pts) {
      const v = p.speed[h]; // km/h
      const d = p.dir[h]; // degrees, where the water flows to
      if (typeof v !== 'number' || typeof d !== 'number') continue; // land: no data
      const kn = v * 0.539957;
      const c = currentColor(kn);
      const el = document.createElement('div');
      el.className = 'dv-wind';
      el.style.pointerEvents = 'none';
      const len = 14 + Math.min(14, kn * 7);
      el.innerHTML =
        `<svg width="30" height="30" viewBox="-15 -15 30 30" style="transform:rotate(${Math.round(d)}deg);transition:transform 300ms;overflow:visible">` +
        `<path d="M0,${-len / 2} L6,${len / 2 - 3} L0,${len / 2 - 7} L-6,${len / 2 - 3} Z" fill="${c}" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>` +
        `<div class="dv-wind-num" style="color:${c}">${kn.toFixed(1)}</div>`;
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map));
    }
  }

  async function load() {
    if (stopped) return;
    if (map.getZoom() < 6) {
      pts = [];
      draw();
      return;
    }
    const b = map.getBounds();
    const w = b.getWest();
    const e = b.getEast();
    const s = Math.max(b.getSouth(), -80);
    const n = Math.min(b.getNorth(), 80);
    const lats: number[] = [];
    const lngs: number[] = [];
    for (let r = 0; r < ROWS_C; r++) {
      for (let c = 0; c < COLS_C; c++) {
        lats.push(+(s + ((r + 0.5) / ROWS_C) * (n - s)).toFixed(3));
        lngs.push(+(w + ((c + 0.5) / COLS_C) * (e - w)).toFixed(3));
      }
    }
    abort?.abort();
    abort = new AbortController();
    try {
      const url =
        `https://marine-api.open-meteo.com/v1/marine?latitude=${lats.join(',')}&longitude=${lngs.join(',')}` +
        `&hourly=ocean_current_velocity,ocean_current_direction&forecast_hours=25&timezone=GMT`;
      const res = await fetch(url, { signal: abort.signal });
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      const arr = Array.isArray(j) ? j : [j];
      pts = arr.map((o, i) => ({ lat: lats[i], lng: lngs[i], speed: o?.hourly?.ocean_current_velocity ?? [], dir: o?.hourly?.ocean_current_direction ?? [] }));
      if (!stopped) draw();
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') console.error('current layer:', err);
    }
  }

  const onMove = () => {
    clearTimeout(timer);
    timer = setTimeout(load, 800);
  };
  map.on('moveend', onMove);
  load();

  return {
    redraw: draw,
    stop() {
      stopped = true;
      clearTimeout(timer);
      abort?.abort();
      map.off('moveend', onMove);
      markers.forEach((m) => m.remove());
      markers = [];
    },
  };
}

// ---- depth lines: contour lines of the sea floor (rough, from the GEBCO grid) ----
export function applyDepthLines(map: maplibregl.Map, on: boolean) {
  const ID = 'dv-depthlines';
  if (!on) {
    if (map.getLayer(ID)) map.removeLayer(ID);
    if (map.getSource(ID)) map.removeSource(ID);
    return;
  }
  if (map.getSource(ID)) return;
  const tiles = `${window.location.origin}/api/depthlines/{z}/{x}/{y}`;
  const before = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
  map.addSource(ID, { type: 'raster', tiles: [tiles], tileSize: 256, minzoom: 3, maxzoom: 12, attribution: 'Depth lines: GEBCO via OpenDEM' });
  map.addLayer({ id: ID, type: 'raster', source: ID, paint: { 'raster-opacity': 0.9 } }, before);
}
