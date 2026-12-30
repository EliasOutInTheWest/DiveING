'use client';

import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { BoatRoute, LngLat, Mode, School, Selection, Spot } from '@/lib/types';
import { depthColorExpression } from '@/lib/depth';
import { activityOf } from '@/lib/activities';
import { applyChartExtras, applyMapTheme, type MapLook } from '@/lib/mapTheme';
import { groupPins, NO_GROUPS_FROM, ringOf, type PinGroup, type PinItem } from '@/lib/cluster';
import { glyphSvg } from '@/lib/glyphs';
import { startFish } from '@/lib/fish';
import { startCurrents, startRain, startWind } from '@/lib/weatherLayer';
import { cartoonFont } from '@/lib/adventureLook';
import { applyDepthLines } from '@/lib/depthLines';
import { placeAt, startPlaces, type PlacesState } from '@/lib/placesLayer';
import type { Place } from '@/lib/osmPlaces';
import { providerTypeOf } from '@/lib/providers';
import { tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';
import { mapWords, translateBasemap } from '@/lib/mapNames';

// ---------------------------------------------------------------
// Basemap switch. If the normal map ever stays plain/white,
// change 'vector' to 'raster' and save: the raster map always draws.
// ---------------------------------------------------------------
const BASEMAP: 'vector' | 'raster' = 'vector';

const VECTOR_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

const RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    basemap: {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
        'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
        'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors © CARTO',
    },
  },
  layers: [{ id: 'basemap', type: 'raster', source: 'basemap' }],
};

const SIGN = '#ea580c'; // schools, shops, rentals
const PIN_SHAPE = 'M24 58C17 46 3 37 3 23.5A21 21 0 1 1 45 23.5C45 37 31 46 24 58Z';
const SIGN_SHAPE = 'M13 3H35A10 10 0 0 1 45 13V34A10 10 0 0 1 35 44H31L24 57 17 44H13A10 10 0 0 1 3 34V13A10 10 0 0 1 13 3Z';
const PANEL_WIDTH = 384; // same as Tailwind w-96 used by the side panels

// Elevation + sea floor depth as tiles (coarse global data, about 450 m in the ocean)
const DEM_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

// shared by the mountain shading, the 3D view and the depth relief
function addDem(map: maplibregl.Map) {
  if (map.getSource('dem')) return;
  map.addSource('dem', {
    type: 'raster-dem',
    tiles: [DEM_TILES],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 12,
    attribution: 'Terrain: Mapzen, GEBCO, ETOPO1, SRTM',
  });
}

type DraftFeature = {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry:
    | { type: 'Point'; coordinates: LngLat }
    | { type: 'LineString'; coordinates: LngLat[] };
};

type Props = {
  spots: Spot[];
  schools: School[];
  visibleSpots: Spot[]; // after filters
  visibleSchools: School[];
  selected: Selection | null;
  routes: BoatRoute[];
  mode: Mode;
  depthMap: boolean;
  terrain3d: boolean;
  look: MapLook;
  fish?: boolean; // swimming fish in the adventure look
  overlay?: 'none' | 'rain' | 'wind' | 'current';
  depthLines?: boolean;
  places?: string[] | null; // courts, pools ... from OpenStreetMap for these activities (empty = all, null = off)
  onPlace?: (p: Place) => void;
  onPlacesState?: (s: PlacesState) => void;
  pickedPlace?: Place | null;
  windHour?: number; // 0 = now ... 24 = in 24 hours
  imperial?: boolean;
  movable?: { kind: 'spot' | 'school'; id: string } | null; // only this pin can be dragged to a new place
  onMove?: (kind: 'spot' | 'school', id: string, lng: number, lat: number) => Promise<boolean>;
  onSelect: (s: Selection | null) => void;
  onMapClick: (p: LngLat) => void;
  onBackgroundClick: () => void;
  embedded?: boolean; // as a part of a longer page: scrolling the page does not zoom the map
};

export default function DiveMap({
  spots,
  schools,
  visibleSpots,
  visibleSchools,
  selected,
  routes,
  mode,
  depthMap,
  terrain3d,
  look = 'adventure',
  fish = true,
  overlay = 'none',
  depthLines = false,
  places = null,
  onPlace,
  onPlacesState,
  pickedPlace = null,
  windHour = 0,
  imperial = false,
  movable = null,
  onMove,
  onSelect,
  onMapClick,
  onBackgroundClick,
  embedded = false,
}: Props) {
  useLang();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const was3d = useRef(false);
  const zoomBefore = useRef<number | null>(null);
  const baseLayers = useRef<string[]>([]);
  const lookRef = useRef(look);
  useEffect(() => {
    lookRef.current = look;
  });

  // Latest values for listeners that live as long as the map
  const modeRef = useRef(mode);
  const moveRef = useRef(onMove);
  const clickRef = useRef(onMapClick);
  const backgroundRef = useRef(onBackgroundClick);
  const placeRef = useRef(onPlace);
  const placesStateRef = useRef(onPlacesState);
  const placesRef = useRef({ activities: places ?? [], own: spots });
  useEffect(() => {
    modeRef.current = mode;
    moveRef.current = onMove;
    clickRef.current = onMapClick;
    backgroundRef.current = onBackgroundClick;
    placeRef.current = onPlace;
    placesStateRef.current = onPlacesState;
    placesRef.current = { activities: places ?? [], own: spots };
  });

  // 1) Create the map once
  useEffect(() => {
    if (!container.current) return;

    // Worker file copied from node_modules into /public (see instructions)
    maplibregl.setWorkerUrl('/maplibre-gl-csp-worker.js');

    const map = new maplibregl.Map({
      container: container.current,
      locale: mapWords(),
      style: BASEMAP === 'vector' ? VECTOR_STYLE : RASTER_STYLE,
      center: [-123.37, 48.42], // [lng, lat], change to your region
      // a link like /map?activity=tennis starts close enough to see the courts
      zoom: embedded ? 9.4 : new URLSearchParams(window.location.search).has('activity') ? 11.4 : 9,
      fadeDuration: 180,
      cooperativeGestures: embedded,
      transformRequest: (url) => cartoonFont(url),
    });
    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    if (!embedded) map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 110 }), 'bottom-left');
    // phones: the list of sources starts closed, it is behind the (i)
    if (window.innerWidth < 640) map.once('load', () => container.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
    map.on('error', (e) => console.error('MAP ERROR:', e.error?.message ?? e));

    map.on('load', () => {
      // remember which layers belong to the basemap, then colour them
      baseLayers.current = map.getStyle().layers.map((l) => l.id);
      translateBasemap(map, baseLayers.current);
      applyMapTheme(map, baseLayers.current, lookRef.current);
      // saved boat routes of the selected school / spot
      map.addSource('routes', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      // boat routes: orange dashes with a white edge, easy to see on land and water
      map.addLayer({
        id: 'routes-edge',
        type: 'line',
        source: 'routes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.85 },
      });
      map.addLayer({
        id: 'routes-line',
        type: 'line',
        source: 'routes',
        layout: { 'line-join': 'round' },
        paint: { 'line-color': '#ff5a1f', 'line-width': 3.5, 'line-dasharray': [2.2, 1.3] },
      });

      // what the user is drawing right now (new pin or new route)
      map.addSource('draft', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'draft-line',
        type: 'line',
        source: 'draft',
        filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#dc2626', 'line-width': 3, 'line-dasharray': [2, 1] },
      });
      map.addLayer({
        id: 'draft-points',
        type: 'circle',
        source: 'draft',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': 7,
          'circle-color': '#dc2626',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });
      setReady(true);
    });

    // clicks on the map are only used while placing a pin or drawing a route
    map.on('click', (e) => {
      if (modeRef.current.type !== 'idle') {
        clickRef.current([e.lngLat.lng, e.lngLat.lat]);
      } else {
        const place = placeAt(map, e.point);
        if (place) placeRef.current?.(place);
        else backgroundRef.current(); // click on empty map: close the panel
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // the map is made once; "embedded" never changes while it lives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 1b) switch between the looks
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    applyMapTheme(map, baseLayers.current, look);
    if (look !== 'classic') addDem(map);
    applyChartExtras(map, look, look !== 'classic' ? 'dem' : null, imperial);
    map.getContainer().dataset.look = look;

    // swimming fish in the water (not in the classic look)
    if (look === 'classic' || !fish) return;
    const water = baseLayers.current.filter((id) => {
      const l = map.getLayer(id);
      return l?.type === 'fill' && /water|ocean|sea|lake/i.test(id) && !/name|label/i.test(id);
    });
    return startFish(map, water);
  }, [look, fish, ready, imperial]);

  // 1c) weather on the map (rain radar / wind arrows)
  const hourRef = useRef(windHour);
  const impRef = useRef(imperial);
  const windRef = useRef<ReturnType<typeof startWind> | null>(null);
  useEffect(() => {
    hourRef.current = windHour;
    impRef.current = imperial;
    windRef.current?.redraw();
  }, [windHour, imperial]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (overlay === 'rain') return startRain(map);
    if (overlay === 'current') {
      const w = startCurrents(map, () => hourRef.current);
      windRef.current = w;
      return () => {
        w.stop();
        windRef.current = null;
      };
    }
    if (overlay === 'wind') {
      const w = startWind(map, () => hourRef.current, () => impRef.current);
      windRef.current = w;
      return () => {
        w.stop();
        windRef.current = null;
      };
    }
  }, [overlay, ready]);

  // depth contour lines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    applyDepthLines(maplibregl, map, depthLines);
  }, [depthLines, ready]);

  // courts, fields, pools ... from OpenStreetMap
  const placesOn = places !== null;
  const placesKey = (places ?? []).join(',');
  const placesLayer = useRef<ReturnType<typeof startPlaces> | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !placesOn) return;
    const layer = startPlaces(map, {
      activities: () => placesRef.current.activities,
      own: () => placesRef.current.own,
      onState: (s) => placesStateRef.current?.(s),
    });
    placesLayer.current = layer;
    return () => {
      placesLayer.current = null;
      layer.stop();
    };
  }, [ready, placesOn]);
  useEffect(() => {
    placesLayer.current?.update();
  }, [placesKey, spots.length]);

  // "zoom in to see more places" was clicked
  useEffect(() => {
    const closer = () => mapRef.current?.easeTo({ zoom: Math.max(mapRef.current.getZoom(), 12), duration: 900 });
    window.addEventListener('dv-closer', closer);
    return () => window.removeEventListener('dv-closer', closer);
  }, []);

  // the chosen place gets a big pin, so you see which one the panel is about
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickedPlace) return;
    const a = activityOf(pickedPlace.a);
    const el = document.createElement('div');
    el.className = 'dv-pin dv-pin-picked';
    el.style.setProperty('--act', a.color);
    el.innerHTML = `<div class="dv-pin-in"><svg class="dv-pin-shape" viewBox="0 0 48 60" aria-hidden="true"><path d="${PIN_SHAPE}"/></svg>${glyphSvg(a.value, 20, '#fff', 2.2)}</div>`;
    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([pickedPlace.x, pickedPlace.y]).addTo(map);
    const wide = window.innerWidth >= 640;
    map.easeTo({ center: [pickedPlace.x, pickedPlace.y], offset: [wide ? PANEL_WIDTH / 2 : 0, 0], duration: 600 });
    return () => {
      marker.remove();
    };
  }, [pickedPlace]);

  // 2) The pins. Pins that would overlap are drawn as one group with a number.
  // Round = spot (colour and icon of its activity), square sign = school, shop, rental or tours.
  const selectedKey = selected ? `${selected.kind}:${selected.id}` : null;
  const pickRef = useRef(selectedKey);
  const drawPins = useRef<() => void>(() => {});
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    type Pin = PinItem & { kind: 'spot' | 'school'; id: string; name: string; icon: string; badge?: string };
    const pins: Pin[] = [];
    const addSpot = (s: Spot) => {
      const a = activityOf(s.activity);
      pins.push({ key: `spot:${s.id}`, kind: 'spot', id: s.id, name: s.name, lng: s.lng, lat: s.lat, color: a.color, icon: a.value });
    };
    const addSchool = (s: School) =>
      pins.push({ key: `school:${s.id}`, kind: 'school', id: s.id, name: s.name, lng: s.lng, lat: s.lat, color: SIGN, icon: providerTypeOf(s.provider_type).value, badge: activityOf(s.activity).value });
    visibleSpots.forEach(addSpot);
    visibleSchools.forEach(addSchool);
    const byKey = new Map(pins.map((p) => [p.key, p]));

    const shown = new Map<string, maplibregl.Marker>();

    function pinMarker(p: Pin) {
      const el = document.createElement('div');
      el.className = `dv-pin ${p.kind === 'school' ? 'dv-pin-sign' : ''}`;
      el.style.setProperty('--act', p.color);
      const badge = p.badge ? `<span class="dv-pin-badge" style="--act:${activityOf(p.badge).color}">${glyphSvg(p.badge, 13, '#fff', 2.6)}</span>` : '';
      el.innerHTML = `<div class="dv-pin-in"><svg class="dv-pin-shape" viewBox="0 0 48 60" aria-hidden="true"><path d="${p.kind === 'school' ? SIGN_SHAPE : PIN_SHAPE}"/></svg>${glyphSvg(p.icon, 20, '#fff', 2.2)}${badge}</div><span class="dv-pin-tip"></span>`;
      (el.lastElementChild as HTMLElement).textContent = p.name;
      const drag = movable?.kind === p.kind && movable.id === p.id;
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: drag }).setLngLat([p.lng, p.lat]).addTo(map!);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', p.name);
      el.tabIndex = 0;
      let justDragged = false;
      if (drag) {
        marker.on('dragstart', () => {
          justDragged = true;
        });
        marker.on('dragend', async () => {
          const q = marker.getLngLat();
          const ok = (await moveRef.current?.(p.kind, p.id, q.lng, q.lat)) ?? false;
          if (!ok) marker.setLngLat([p.lng, p.lat]); // saving failed: snap back
          setTimeout(() => (justDragged = false), 50);
        });
        el.title = tr('Drag to the new place');
      }
      const open = (e: Event) => {
        if (justDragged) {
          e.stopPropagation();
          return;
        }
        if (modeRef.current.type !== 'idle') return; // let the map handle the click
        e.stopPropagation();
        onSelect({ kind: p.kind, id: p.id });
      };
      el.addEventListener('click', open);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open(e);
        }
      });
      return marker;
    }

    function groupMarker(g: PinGroup) {
      const el = document.createElement('div');
      const n = g.items.length;
      const size = n < 10 ? 40 : n < 50 ? 48 : 58;
      el.className = 'dv-cluster';
      el.style.width = el.style.height = `${size}px`;
      el.style.setProperty('--ring', ringOf(g.items));
      el.innerHTML = `<span>${n}</span>`;
      const marker = new maplibregl.Marker({ element: el }).setLngLat([g.lng, g.lat]).addTo(map!);
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', tr('{n} places, zoom in', { n }));
      el.tabIndex = 0;
      const open = (e: Event) => {
        if (modeRef.current.type !== 'idle') return;
        e.stopPropagation();
        const b = new maplibregl.LngLatBounds();
        g.items.forEach((p) => b.extend([p.lng, p.lat]));
        const cam = map!.cameraForBounds(b, { padding: 90, maxZoom: NO_GROUPS_FROM });
        map!.easeTo({ center: [g.lng, g.lat], ...cam, zoom: Math.max(map!.getZoom() + 1, Math.min(NO_GROUPS_FROM, cam?.zoom ?? 0)), duration: 600 });
      };
      el.addEventListener('click', open);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open(e);
        }
      });
      return marker;
    }

    function draw() {
      const pick = pickRef.current;
      const alone = new Set<string>();
      if (pick) alone.add(pick);
      if (movable) alone.add(`${movable.kind}:${movable.id}`);
      const groups = groupPins(pins, Math.floor(map!.getZoom() * 2) / 2, alone);
      const want = new Set(groups.map((g) => g.id));
      shown.forEach((m, id) => {
        if (want.has(id)) return;
        m.remove();
        shown.delete(id);
      });
      for (const g of groups) if (!shown.has(g.id)) shown.set(g.id, g.items.length === 1 ? pinMarker(byKey.get(g.items[0].key)!) : groupMarker(g));
      // the chosen pin grows, all others step back
      shown.forEach((m, id) => {
        const el = m.getElement();
        el.classList.toggle('dv-pin-picked', id === pick);
        el.style.zIndex = id === pick ? '5' : '';
        // second value: in the 3D view, when a mountain is in front of the pin
        m.setOpacity(pick && id !== pick ? '0.45' : '1', pick && id !== pick ? '0.4' : '0.85');
      });
    }
    drawPins.current = draw;
    draw();
    map.on('zoomend', draw);

    return () => {
      map.off('zoomend', draw);
      drawPins.current = () => {};
      shown.forEach((m) => m.remove());
      shown.clear();
    };
  }, [visibleSpots, visibleSchools, onSelect, movable]);

  // 2b) Another pin was chosen
  useEffect(() => {
    pickRef.current = selectedKey;
    drawPins.current();
  }, [selectedKey]);

  // 3) Selecting zooms in a bit, selecting another pin only moves, deselecting zooms back out
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!selected) {
      if (zoomBefore.current !== null) {
        map.easeTo({ zoom: zoomBefore.current, duration: 700 });
        zoomBefore.current = null;
      }
      return;
    }

    const item =
      selected.kind === 'spot'
        ? spots.find((s) => s.id === selected.id)
        : schools.find((s) => s.id === selected.id);
    if (!item) return;

    let zoom = map.getZoom();
    if (zoomBefore.current === null) {
      zoomBefore.current = zoom; // remember where we came from
      zoom = Math.min(Math.max(zoom + 1.5, 9), 14);
    }

    const wide = window.innerWidth >= 640;
    map.easeTo({
      center: [item.lng, item.lat],
      zoom,
      offset: [wide ? PANEL_WIDTH / 2 : 0, 0],
      duration: 700,
    });
    // only re-run when the selection changes, not when data is edited
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // 4) Draw the saved boat routes of the selection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const source = map.getSource('routes') as maplibregl.GeoJSONSource | undefined;
    source?.setData({
      type: 'FeatureCollection',
      features: routes.map((r) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: r.geojson,
      })),
    });

    if (routes.length > 0 && modeRef.current.type === 'idle') {
      const bounds = new maplibregl.LngLatBounds();
      routes.forEach((r) => r.geojson.coordinates.forEach((c) => bounds.extend(c)));
      const wide = window.innerWidth >= 640;
      map.fitBounds(bounds, {
        padding: { top: 150, bottom: 110, left: (wide ? PANEL_WIDTH : 0) + 50, right: 60 },
        maxZoom: 13,
        duration: 700,
      });
    }
  }, [routes, ready]);

  // 5) Draw the new pin / the route being drawn
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const source = map.getSource('draft') as maplibregl.GeoJSONSource | undefined;
    if (!source) return;

    const features: DraftFeature[] = [];

    if (mode.type === 'place' && mode.at) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Point', coordinates: mode.at },
      });
    }

    if (mode.type === 'route') {
      const school = schools.find((s) => s.id === mode.schoolId);
      const spot = mode.spotId ? spots.find((s) => s.id === mode.spotId) : undefined;
      if (school) {
        const line: LngLat[] = [[school.lng, school.lat], ...mode.waypoints];
        if (spot) line.push([spot.lng, spot.lat]);
        if (line.length >= 2) {
          features.push({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: line },
          });
        }
        mode.waypoints.forEach((p) =>
          features.push({
            type: 'Feature',
            properties: {},
            geometry: { type: 'Point', coordinates: p },
          })
        );
      }
    }

    source.setData({ type: 'FeatureCollection', features });
  }, [mode, ready, spots, schools]);

  // 6) Crosshair cursor while placing / drawing
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = mode.type === 'idle' ? '' : 'crosshair';
  }, [mode.type]);

  // 7) Depth map (colours + relief of the sea floor) and 3D view
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    // The depth map uses its own, coarser tile source: from zoom 10 up the tiles contain patches of single
    // surveys with hard edges and flat areas. Stopping at zoom 9 (about the resolution of the real data) and
    // stretching smoothly gives a clean picture.
    if (depthMap && !map.getSource('dem-depth')) {
      map.addSource('dem-depth', {
        type: 'raster-dem',
        tiles: [DEM_TILES],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 9,
        attribution: 'Depth: GEBCO, ETOPO1 via Mapzen',
      });
    }
    if (depthMap || terrain3d) addDem(map);

    if (depthMap && !map.getLayer('depth-color')) {
      // put the layers below the labels of the basemap
      const firstSymbol = map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
      map.addLayer(
        {
          id: 'depth-color',
          type: 'color-relief',
          source: 'dem-depth',
          paint: {
            'color-relief-color': depthColorExpression() as never,
            'color-relief-opacity': 0.8,
          },
        },
        firstSymbol
      );
      map.addLayer(
        {
          id: 'depth-hillshade',
          type: 'hillshade',
          source: 'dem',
          paint: {
            'hillshade-exaggeration': 0.3,
            'hillshade-shadow-color': '#0b2a4a',
            'hillshade-highlight-color': '#ffffff',
          },
        },
        firstSymbol
      );
    }
    for (const id of ['depth-color', 'depth-hillshade']) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', depthMap ? 'visible' : 'none');
      }
    }

    if (terrain3d) {
      map.setTerrain({ source: 'dem', exaggeration: 2 });
      map.easeTo({ pitch: 55 });
      was3d.current = true;
    } else if (was3d.current) {
      map.setTerrain(null);
      map.easeTo({ pitch: 0 });
      was3d.current = false;
    }
    // the depth map brings its own shading, twice would be too dark
    for (const id of ['dv-relief', 'adv-hills']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', depthMap ? 'none' : 'visible');
  }, [depthMap, terrain3d, ready, look]);



  return <div ref={container} className="h-full w-full" />;
}
