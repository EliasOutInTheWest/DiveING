'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fetchAll } from '@/lib/fetchAll';
import {
  SCHOOL_COLUMNS,
  SPOT_COLUMNS,
  type BoatRoute,
  type LngLat,
  type Mode,
  type RatingInfo,
  type School,
  type Selection,
  type Spot,
} from '@/lib/types';
import DiveMap from '@/components/DiveMap';
import MapSearch from '@/components/map/MapSearch';
import Glyph from '@/components/Glyph';
import { isLook, type MapLook } from '@/lib/mapTheme';
import MapSettings, { type MapSettingsValue, type Overlay } from '@/components/map/MapSettings';
import dynamic from 'next/dynamic';
import SidePanel from '@/components/SidePanel';
import PeekCard from '@/components/map/PeekCard';
import PlacePanel, { placeTitle, surfaceName } from '@/components/map/PlacePanel';
import type { Place } from '@/lib/osmPlaces';
import type { PlacesState } from '@/lib/placesLayer';
const CreatePanel = dynamic(() => import('@/components/CreatePanel'), { ssr: false });
import AuthBox from '@/components/AuthBox';
const AdminPanel = dynamic(() => import('@/components/AdminPanel'), { ssr: false });
const FilterPanel = dynamic(() => import('@/components/FilterPanel'), { ssr: false });
import { DEFAULT_FILTERS, activeFilterCount, applyFilters, type Filters } from '@/lib/filters';
import AuthProvider, { useAuth } from '@/components/AuthProvider';
import { DirtyProvider, useDirty } from '@/components/DirtyContext';
import { DEPTH_LEGEND_GRADIENT, DEPTH_STOPS } from '@/lib/depth';
import ActivityChips from '@/components/ActivityChips';
import { ACTIVITY_VALUES, activityOf, isWaterSport } from '@/lib/activities';
import { loadDraft } from '@/lib/drafts';
import { lower, tr } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

// The provider makes "who is logged in" available to everything inside
export default function MapApp() {
  useLang();
  return (
    <AuthProvider>
      <DirtyProvider>
        <MapView />
      </DirtyProvider>
    </AuthProvider>
  );
}

function MapView() {
  useLang();
  const { user, isAdmin, isVerified, schoolIds, activities, setActivities, approval, guestPosts, postsWait, pendingCount, loading: authLoading } = useAuth();
  const { isDirty } = useDirty();
  const [spots, setSpots] = useState<Spot[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [peek, setPeek] = useState<string | null>(null); // phones: this one shows only a small card, so the map stays visible
  const pick = useCallback((s: Selection | null) => {
    setPeek(null);
    setSelected(s);
  }, []);
  const [mode, setMode] = useState<Mode>({ type: 'idle' });
  const [routes, setRoutes] = useState<BoatRoute[]>([]);
  const [routesVersion, setRoutesVersion] = useState(0);
  const [depthMap, setDepthMap] = useState(false);
  const [view3d, setView3d] = useState(false);
  const [look, setLook] = useState<MapLook>('adventure');
  const [fish, setFish] = useState(true);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [depthLines, setDepthLines] = useState(false);
  const [places, setPlaces] = useState(true); // courts, pools ... from OpenStreetMap
  const [placesState, setPlacesState] = useState<PlacesState>('idle');
  const [place, setPlace] = useState<Place | null>(null);
  const [prefill, setPrefill] = useState<Record<string, string> | undefined>();
  const [windHour, setWindHour] = useState(0);
  const [moving, setMoving] = useState<{ kind: 'spot' | 'school'; id: string } | null>(null);
  const [imperial, setImperial] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('dv-map-style');
      if (isLook(saved)) setLook(saved);
      if (localStorage.getItem('dv-fish') === 'off') setFish(false);
      if (localStorage.getItem('dv-places') === 'off') setPlaces(false);
      setImperial(localStorage.getItem('dv-units') === 'imperial');
    } catch {}
  }, []);
  useEffect(() => {
    if (moving && (!selected || selected.id !== moving.id)) setMoving(null);
  }, [selected, moving]);
  function changeSettings(p: Partial<MapSettingsValue>) {
    if (p.look !== undefined) {
      setLook(p.look);
      try {
        localStorage.setItem('dv-map-style', p.look);
      } catch {}
    }
    if (p.fish !== undefined) {
      setFish(p.fish);
      try {
        localStorage.setItem('dv-fish', p.fish ? 'on' : 'off');
      } catch {}
    }
    if (p.places !== undefined) {
      setPlaces(p.places);
      if (!p.places) setPlace(null);
      try {
        localStorage.setItem('dv-places', p.places ? 'on' : 'off');
      } catch {}
    }
    if (p.depth !== undefined) setDepthMap(p.depth);
    if (p.view3d !== undefined) setView3d(p.view3d);
    if (p.overlay !== undefined) setOverlay(p.overlay);
    if (p.depthLines !== undefined) setDepthLines(p.depthLines);
    if (p.windHour !== undefined) setWindHour(p.windHour);
  }
  const [ratings, setRatings] = useState<Record<string, RatingInfo>>({});
  const [ratingsVersion, setRatingsVersion] = useState(0);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [likedSpotIds, setLikedSpotIds] = useState<Set<string>>(new Set());
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [likesVersion, setLikesVersion] = useState(0);
  const uid = user?.id;

  // load spots and schools
  useEffect(() => {
    async function load() {
      const [spotsRes, schoolsRes] = await Promise.all([
        fetchAll<Spot>('spots', SPOT_COLUMNS),
        fetchAll<School>('schools', SCHOOL_COLUMNS),
      ]);
      if (spotsRes.error) console.error('spots error:', spotsRes.error);
      if (schoolsRes.error) console.error('schools error:', schoolsRes.error);
      setSpots(spotsRes.data);
      setSchools(schoolsRes.data);
    }
    load();
  }, []);

  // new spots that wait for an admin: the author and admins see them already
  const [pendingSpots, setPendingSpots] = useState<Set<string>>(new Set());
  const [pendingVersion, setPendingVersion] = useState(0);
  useEffect(() => {
    if (!uid || approval === 'off') {
      setPendingSpots((p) => (p.size ? new Set() : p));
      return;
    }
    let cancelled = false;
    supabase
      .from('spots')
      .select(SPOT_COLUMNS)
      .eq('status', 'pending')
      .limit(500)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const rows = data as unknown as Spot[];
        setPendingSpots(new Set(rows.map((r) => r.id)));
        // the list of spots may have been loaded before the login was known
        setSpots((prev) => {
          const have = new Set(prev.map((s) => s.id));
          const fresh = rows.filter((r) => !have.has(r.id));
          return fresh.length ? [...prev, ...fresh] : prev;
        });
      });
    return () => {
      cancelled = true;
    };
  }, [uid, approval, pendingVersion, pendingCount, spots.length]);

  // makes sure the map knows a spot or school. It does not when somebody sent it in after the map was opened.
  const loadItem = useCallback(
    async (kind: 'spot' | 'school', id: string): Promise<boolean> => {
      if ((kind === 'spot' ? spots : schools).some((x) => x.id === id)) return true;
      const { data, error } = await supabase
        .from(kind === 'spot' ? 'spots' : 'schools')
        .select(kind === 'spot' ? SPOT_COLUMNS : SCHOOL_COLUMNS)
        .eq('id', id)
        .maybeSingle();
      if (error) console.error(`${kind} error:`, error.message);
      if (!data) return false;
      const add = <T extends { id: string }>(list: T[]) => (list.some((x) => x.id === id) ? list : [...list, data as unknown as T]);
      if (kind === 'spot') setSpots(add);
      else setSchools(add);
      return true;
    },
    [spots, schools]
  );
  // opens it on the map; false when it does not exist (any more)
  const openItem = useCallback(
    async (kind: 'spot' | 'school', id: string): Promise<boolean> => {
      if (!(await loadItem(kind, id))) return false;
      setMode({ type: 'idle' });
      setSelected({ kind, id });
      return true;
    },
    [loadItem]
  );

  // load likes: the numbers for everybody, and which spots I liked
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const countRes = await supabase.rpc('spot_like_counts');
      const counts: Record<string, number> = {};
      ((countRes.data as { spot_id: string; like_count: number }[] | null) ?? []).forEach((r) => {
        counts[r.spot_id] = Number(r.like_count);
      });
      let mine = new Set<string>();
      if (uid) {
        const { data } = await supabase.from('spot_likes').select('spot_id').eq('user_id', uid);
        mine = new Set(((data as { spot_id: string }[] | null) ?? []).map((r) => r.spot_id));
      }
      if (cancelled) return;
      setLikeCounts(counts);
      setLikedSpotIds(mine);
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, likesVersion]);

  // links: /map?spot=ID selects a spot, /map?favourites=1 shows favourites only, /map?activity=hiking
  const [linkSpot, setLinkSpot] = useState<string | null>(null);
  const [linkSchool, setLinkSchool] = useState<string | null>(null);
  const [linkFavourites, setLinkFavourites] = useState(false);
  const [linkActivity, setLinkActivity] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setLinkSpot(params.get('spot'));
    setLinkSchool(params.get('school'));
    setLinkFavourites(params.get('favourites') === '1');
    setLinkActivity(params.get('activity')); // /map?activity=hiking from the start page
    // came back from the confirmation email with a half-finished spot
    if (params.get('draft') === 'spot') {
      const d = loadDraft<{ at: LngLat }>('spot');
      if (d) setMode({ type: 'place', kind: 'spot', at: d.at });
    }
    if (params.get('admin') === '1') setAdminOpen(true); // from the admin button on the other pages
  }, []);

  useEffect(() => {
    if (!linkActivity || authLoading) return; // first who is logged in, otherwise the saved choice would win
    // one or several: /map?activity=tennis,volleyball
    const wanted = linkActivity.split(',').filter((v) => ACTIVITY_VALUES.includes(v));
    if (wanted.length > 0) setActivities(wanted);
    setLinkActivity(null);
  }, [linkActivity, setActivities, authLoading]);

  useEffect(() => {
    if (!linkSpot || spots.length === 0) return;
    // not in the list: it may wait for approval, so first see who is logged in
    if (authLoading && !spots.some((s) => s.id === linkSpot)) return;
    setLinkSpot(null);
    void openItem('spot', linkSpot);
  }, [linkSpot, spots, authLoading, openItem]);

  useEffect(() => {
    if (!linkSchool || schools.length === 0) return;
    if (schools.some((s) => s.id === linkSchool)) setSelected({ kind: 'school', id: linkSchool });
    setLinkSchool(null);
  }, [linkSchool, schools]);

  useEffect(() => {
    if (!linkFavourites || !uid) return;
    setFilters((f) => ({ ...f, favouritesOnly: true }));
    setFiltersOpen(true);
    setLinkFavourites(false);
  }, [linkFavourites, uid]);

  // "favourites only" makes no sense when logged out
  useEffect(() => {
    if (!uid) setFilters((f) => (f.favouritesOnly ? { ...f, favouritesOnly: false } : f));
  }, [uid]);

  // load the average ratings of all spots and schools
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [spotRes, schoolRes] = await Promise.all([
        supabase.from('spot_ratings').select('spot_id,avg_rating,review_count'),
        supabase.from('school_ratings').select('school_id,avg_rating,review_count'),
      ]);
      if (cancelled) return;
      const map: Record<string, RatingInfo> = {};
      ((spotRes.data as { spot_id: string; avg_rating: number; review_count: number }[] | null) ?? []).forEach((r) => {
        map[`spot:${r.spot_id}`] = { avg: Number(r.avg_rating), count: Number(r.review_count) };
      });
      ((schoolRes.data as { school_id: string; avg_rating: number; review_count: number }[] | null) ?? []).forEach((r) => {
        map[`school:${r.school_id}`] = { avg: Number(r.avg_rating), count: Number(r.review_count) };
      });
      setRatings(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [ratingsVersion]);

  // load the boat routes of the selected school / spot
  useEffect(() => {
    let cancelled = false;
    async function loadRoutes() {
      if (!selected) {
        setRoutes((prev) => (prev.length ? [] : prev));
        return;
      }
      const args =
        selected.kind === 'school'
          ? { p_school: selected.id, p_spot: null }
          : { p_school: null, p_spot: selected.id };
      const { data, error } = await supabase.rpc('get_boat_routes', args);
      if (cancelled) return;
      if (error) {
        console.error('routes error:', error.message);
        setRoutes([]);
        return;
      }
      setRoutes((data as BoatRoute[]) ?? []);
    }
    loadRoutes();
    return () => {
      cancelled = true;
    };
  }, [selected, routesVersion]);

  const item = selected
    ? selected.kind === 'spot'
      ? spots.find((s) => s.id === selected.id)
      : schools.find((s) => s.id === selected.id)
    : undefined;

  // pins after the filters
  const filtered = useMemo(
    () => applyFilters(spots, schools, filters, likedSpotIds, activities),
    [spots, schools, filters, likedSpotIds, activities]
  );
  // the open spot or school always has a pin, also when it was found by search and the filters hide it
  const extraSpot = selected?.kind === 'spot' && item && !filtered.visibleSpots.some((x) => x.id === item.id) ? (item as Spot) : null;
  const extraSchool = selected?.kind === 'school' && item && !filtered.visibleSchools.some((x) => x.id === item.id) ? (item as School) : null;
  const visibleSpots = useMemo(() => (extraSpot ? [...filtered.visibleSpots, extraSpot] : filtered.visibleSpots), [filtered, extraSpot]);
  const visibleSchools = useMemo(() => (extraSchool ? [...filtered.visibleSchools, extraSchool] : filtered.visibleSchools), [filtered, extraSchool]);
  const countryCodes = useMemo(() => {
    const set = new Set<string>();
    spots.forEach((s) => s.country_code && set.add(s.country_code));
    schools.forEach((s) => s.country_code && set.add(s.country_code));
    return [...set];
  }, [spots, schools]);
  const spotsOfChoice = useMemo(
    () => spots.filter((s) => activities.length === 0 || activities.includes(s.activity)).length,
    [spots, activities]
  );
  const showDepthFilter = activities.length === 0 || activities.includes('diving');
  // currents belong to water sports: hidden when somebody only looks at tennis courts or trails
  const showCurrent = activities.length === 0 || activities.some(isWaterSport);
  const shownOverlay: Overlay = overlay === 'current' && !showCurrent ? 'none' : overlay;
  const hasUnknownCountry = useMemo(
    () => spots.some((s) => !s.country_code) || schools.some((s) => !s.country_code),
    [spots, schools]
  );
  const filterCount = activeFilterCount(filters);

  async function toggleSpotLike(spotId: string) {
    if (!uid || !isVerified) return;
    const liked = likedSpotIds.has(spotId);
    // show the change right away, then save it
    setLikedSpotIds((prev) => {
      const next = new Set(prev);
      if (liked) next.delete(spotId);
      else next.add(spotId);
      return next;
    });
    setLikeCounts((prev) => ({ ...prev, [spotId]: Math.max(0, (prev[spotId] ?? 0) + (liked ? -1 : 1)) }));

    const { error } = liked
      ? await supabase.from('spot_likes').delete().eq('spot_id', spotId).eq('user_id', uid)
      : await supabase.from('spot_likes').insert({ spot_id: spotId });
    if (error) {
      console.error('like error:', error.message);
      setLikesVersion((v) => v + 1); // go back to what is really saved
    }
  }

  function handleSaved(kind: 'spot' | 'school', updated: Spot | School) {
    if (kind === 'spot') {
      setSpots((prev) => prev.map((s) => (s.id === updated.id ? (updated as Spot) : s)));
    } else {
      setSchools((prev) => prev.map((s) => (s.id === updated.id ? (updated as School) : s)));
    }
  }

  function handleDeleted(kind: 'spot' | 'school', id: string) {
    if (kind === 'spot') setSpots((prev) => prev.filter((s) => s.id !== id));
    else setSchools((prev) => prev.filter((s) => s.id !== id));
    setMode({ type: 'idle' });
    setSelected(null);
    setRoutesVersion((v) => v + 1);
  }

  async function handleMove(kind: 'spot' | 'school', id: string, lng: number, lat: number) {
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/admin/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ kind, id, lng, lat }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(j.error ? tr(j.error) : tr('Could not move it.'));
        return false;
      }
      const upd = <T extends { id: string }>(arr: T[]) => arr.map((x) => (x.id === id ? { ...x, lat: j.lat ?? lat, lng: j.lng ?? lng } : x));
      if (kind === 'spot') setSpots((prev) => upd(prev));
      else setSchools((prev) => upd(prev));
      setMoving(null);
      return true;
    } catch {
      alert(tr('Could not move it. Please check your connection.'));
      return false;
    }
  }

  function handleCreated(kind: 'spot' | 'school', created: Spot | School) {
    if (kind === 'spot') {
      setSpots((prev) => [...prev, created as Spot]);
      setPendingVersion((v) => v + 1);
    } else setSchools((prev) => [...prev, created as School]);
    setMode({ type: 'idle' });
    setSelected({ kind, id: created.id });
  }

  function startPlace(kind: 'spot' | 'school') {
    setSelected(null);
    setPlace(null);
    setPrefill(undefined);
    setMode({ type: 'place', kind, at: null });
  }

  // click on the empty map closes the panel (and asks first if there is unsaved input)
  const handleBackgroundClick = useCallback(() => {
    setPlace(null);
    if (!selected) return;
    if (isDirty() && !window.confirm(tr('You have unsaved changes. Close this panel anyway?'))) return;
    setSelected(null);
  }, [selected, isDirty]);

  // a court, pool ... from OpenStreetMap
  const handlePlace = useCallback(
    (p: Place) => {
      if (isDirty() && !window.confirm(tr('You have unsaved changes. Close this panel anyway?'))) return;
      setSelected(null);
      setPlace(p);
    },
    [isDirty]
  );
  useEffect(() => {
    if (selected) setPlace(null);
  }, [selected]);
  function addPlace(p: Place) {
    const t = p.t;
    const facts = [
      t.text,
      p.c > 1 ? `${p.c} ${lower(activityOf(p.a).spots)}.` : null,
      t.surface ? tr('Surface: {surface}.', { surface: lower(surfaceName(t.surface)) }) : null,
      t.lit && t.lit !== 'no' ? tr('Lights at night.') : null,
    ].filter(Boolean);
    setPrefill({ activity: p.a, provider_type: 'school', name: placeTitle(p), description: facts.join(' ') });
    setPlace(null);
    setMode({ type: 'place', kind: 'spot', at: [p.x, p.y] });
  }

  // clicks on the map while placing a pin / drawing a route
  const handleMapClick = useCallback((p: LngLat) => {
    setMode((m) => {
      if (m.type === 'place') return { ...m, at: p };
      if (m.type === 'route') return { ...m, waypoints: [...m.waypoints, p] };
      return m;
    });
  }, []);

  // Who may edit the selected item?
  let canEdit = false;
  let hint = '';
  if (selected && item) {
    if (isAdmin) {
      canEdit = true;
    } else if (selected.kind === 'spot') {
      canEdit = isVerified;
      hint = user ? tr('Please confirm your email to edit spots.') : tr('Log in to edit this spot.');
    } else {
      canEdit = schoolIds.includes(selected.id);
      hint = tr('Only staff of this school (and admins) can edit this page.');
    }
  }

  const canAddSpot = isAdmin || isVerified || guestPosts;

  return (
    <div className="dv-mapwrap relative h-full w-full">
      <DiveMap
        spots={spots}
        schools={schools}
        visibleSpots={visibleSpots}
        visibleSchools={visibleSchools}
        selected={selected}
        routes={routes}
        mode={mode}
        depthMap={depthMap && showDepthFilter}
        terrain3d={view3d && mode.type === 'idle'}
        look={look}
        fish={fish}
        overlay={shownOverlay}
        depthLines={depthLines && showDepthFilter}
        places={places && mode.type === 'idle' ? activities : null}
        onPlace={handlePlace}
        onPlacesState={setPlacesState}
        pickedPlace={place}
        windHour={windHour}
        imperial={imperial}
        movable={mode.type === 'idle' ? moving : null}
        onMove={handleMove}
        onSelect={pick}
        onMapClick={handleMapClick}
        onBackgroundClick={handleBackgroundClick}
      />


      {moving && (
        <div className="absolute left-1/2 top-[4.25rem] z-[12] flex w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-lg">
          <span>{tr('Drag the pin to the new place. It saves when you let go.')}</span>
          <button onClick={() => setMoving(null)} className="rounded-full bg-white/25 px-3 py-1">{tr('Cancel')}</button>
        </div>
      )}

      {/* toolbar: add pins, hints while placing / drawing */}
      <div className="dv-toolbar absolute left-1/2 top-14 z-10 flex w-max max-w-[calc(100%-1.25rem)] -translate-x-1/2 items-center gap-2 !rounded-full bg-white p-1.5 text-sm text-gray-900 shadow sm:top-2.5">
        {mode.type === 'idle' && (
          <>
            <MapSearch spots={spots} schools={schools} onSelect={setSelected} />
            {canAddSpot && (
              <button
                onClick={() => startPlace('spot')}
                className="dv-tool bg-sky-600 text-white hover:bg-sky-700"
              >
                <Glyph name="plus" size={17} width={2.8} />
                {tr('Add spot')}
              </button>
            )}
            {isAdmin && (
              <button
                onClick={() => startPlace('school')}
                className="dv-tool bg-orange-500 text-white hover:bg-orange-600"
              >
                <Glyph name="plus" size={17} width={2.8} />
                <span className="sm:hidden">{tr('Shop')}</span>
                <span className="hidden sm:inline">{tr('Add school, rental or shop')}</span>
              </button>
            )}
            {!canAddSpot && <span className="whitespace-nowrap px-1 text-gray-600">{tr('Log in to add spots')}</span>}
            <button
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className={`dv-tool ${filterCount > 0 || filtersOpen ? 'bg-sky-100 text-sky-800' : 'bg-gray-100 hover:bg-gray-200'}`}
            >
              <Glyph name="filter" size={17} width={2.4} />
              {tr('Filters{x}', { x: filterCount > 0 ? ` (${filterCount})` : '' })}
            </button>
          </>
        )}
        {mode.type === 'place' && (
          <>
            <span className="pl-3">
              {mode.at
                ? tr('Click the map to move the pin')
                : mode.kind === 'spot'
                  ? tr('Click on the map to place the new spot')
                  : tr('Click on the map to place the new school, rental or shop')}
            </span>
            <button
              onClick={() => setMode({ type: 'idle' })}
              className="dv-tool bg-gray-100 hover:bg-gray-200"
            >
              {tr('Cancel')}
            </button>
          </>
        )}
        {mode.type === 'route' && (
          <span className="px-3 py-1">{tr('Drawing a boat route: click along the water to add points')}</span>
        )}
        {mode.type === 'idle' && filtersOpen && (
          <FilterPanel
            filters={filters}
            onChange={setFilters}
            countryCodes={countryCodes}
            hasUnknownCountry={hasUnknownCountry}
            shown={filtered.visibleSpots.length}
            total={spotsOfChoice}
            loggedIn={!!user}
            showDepth={showDepthFilter}
          />
        )}
      </div>

      {/* favourite activities: only these are shown on the map (and in the feed) */}
      {mode.type === 'idle' && (
        <div className="absolute left-1/2 top-[6.75rem] z-[9] w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-full bg-white/90 p-1.5 shadow sm:top-[4.1rem]">
          <ActivityChips value={activities} onChange={setActivities} compact />
        </div>
      )}
      {mode.type === 'idle' && placesState !== 'idle' && !filtersOpen && !moving && !place && !selected && (
        <div role="status" className="absolute left-1/2 top-[9.4rem] z-[8] w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 sm:top-[6.9rem]">
          {placesState === 'zoom' ? (
            <button type="button" onClick={() => window.dispatchEvent(new Event('dv-closer'))} className="dv-hint dv-hint-btn">
              {tr('Zoom in to see more places')}
            </button>
          ) : (
            <span className="dv-hint">{placesState === 'loading' ? tr('Looking for places…') : tr('Some places could not be loaded. Move the map to try again.')}</span>
          )}
        </div>
      )}

      {/* depth map controls + legend */}
      <div className="absolute bottom-24 right-2.5 z-10 flex flex-col items-end gap-2 sm:bottom-10">
        {depthMap && showDepthFilter && (
          <div className="w-56 rounded bg-white/95 p-2 text-[11px] leading-snug text-gray-700 shadow">
            <div className="mb-1 font-medium text-gray-900">{tr('Depth (m)')}</div>
            <div className="h-2.5 rounded" style={{ background: DEPTH_LEGEND_GRADIENT }} />
            <div className="mt-0.5 flex justify-between">
              {DEPTH_STOPS.map((s, i) => (
                <span key={s.depth}>
                  {s.depth}
                  {i === DEPTH_STOPS.length - 1 ? '+' : ''}
                </span>
              ))}
            </div>
            <p className="mt-1.5 text-gray-600">
              {tr('Rough overview from coarse global data (about 450 m resolution). Not for dive planning or navigation.')}
            </p>
            <p className="text-gray-400">{tr('Data: GEBCO / ETOPO1 via Mapzen Terrain Tiles.')}</p>
          </div>
        )}
        <MapSettings
          value={{ look, fish, places, depth: depthMap, depthLines, view3d, overlay: shownOverlay, windHour }}
          onChange={changeSettings}
          showDepth={showDepthFilter}
          showCurrent={showCurrent}
        />
      </div>

      <AuthBox onOpenAdmin={() => setAdminOpen(true)} />
      {isAdmin && adminOpen && (
        <AdminPanel
          onClose={() => setAdminOpen(false)}
          onShow={async (kind, id) => {
            const found = await openItem(kind, id);
            if (found) {
              setPeek(window.innerWidth < 640 ? id : null);
              setAdminOpen(false);
            }
            return found;
          }}
          onChanged={(kind, id, approved) => {
            if (kind === 'spot') {
              setPendingSpots((prev) => {
                const next = new Set(prev);
                next.delete(id);
                return next;
              });
              if (approved) void loadItem('spot', id); // public now, so its pin belongs on this map too
              else handleDeleted('spot', id);
            }
            if (kind === 'review') setRatingsVersion((v) => v + 1);
          }}
        />
      )}

      {mode.type === 'place' && mode.at && (
        <CreatePanel
          key={`new-${mode.kind}`}
          kind={mode.kind}
          at={mode.at}
          isAdmin={isAdmin}
          postsWait={postsWait}
          defaultActivity={activities[0] ?? 'diving'}
          start={prefill}
          onCancel={() => setMode({ type: 'idle' })}
          onCreated={handleCreated}
        />
      )}

      {mode.type === 'idle' && place && !selected && (
        <PlacePanel key={place.id} place={place} canAdd={canAddSpot} onAdd={() => addPlace(place)} onClose={() => setPlace(null)} />
      )}

      {mode.type === 'idle' && selected && item && peek === selected.id && !adminOpen && (
        <PeekCard
          kind={selected.kind}
          item={item}
          pending={selected.kind === 'spot' && pendingSpots.has(selected.id)}
          onDetails={() => setPeek(null)}
          onApprovals={() => setAdminOpen(true)}
          onClose={() => pick(null)}
        />
      )}

      {mode.type !== 'place' && selected && item && peek !== selected.id && (
        <SidePanel
          key={`${selected.kind}-${selected.id}`}
          kind={selected.kind}
          item={item}
          canEdit={canEdit}
          hint={hint}
          spots={spots}
          schools={schools}
          routes={routes}
          mode={mode}
          setMode={setMode}
          onClose={() => {
            setMode({ type: 'idle' });
            setSelected(null);
          }}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
          onSelectSpot={(id) => setSelected({ kind: 'spot', id })}
          onStartMove={() => selected && setMoving({ kind: selected.kind, id: selected.id })}
          onRoutesChanged={() => setRoutesVersion((v) => v + 1)}
          rating={ratings[`${selected.kind}:${selected.id}`]}
          onReviewsChanged={() => setRatingsVersion((v) => v + 1)}
          liked={selected.kind === 'spot' && likedSpotIds.has(selected.id)}
          likeCount={selected.kind === 'spot' ? (likeCounts[selected.id] ?? 0) : 0}
          canLike={isVerified}
          onToggleLike={selected.kind === 'spot' ? () => toggleSpotLike(selected.id) : undefined}
          onOpen={(s) => {
            setMode({ type: 'idle' });
            setSelected(s);
          }}
          pending={selected.kind === 'spot' && pendingSpots.has(selected.id)}
          onOpenApprovals={() => setAdminOpen(true)}
        />
      )}
    </div>
  );
}
