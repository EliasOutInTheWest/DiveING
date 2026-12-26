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
import Logo from '@/components/nav/Logo';
import type { MapLook } from '@/lib/mapTheme';
import MapSettings, { type MapSettingsValue, type Overlay } from '@/components/map/MapSettings';
import dynamic from 'next/dynamic';
import SidePanel from '@/components/SidePanel';
const CreatePanel = dynamic(() => import('@/components/CreatePanel'), { ssr: false });
import AuthBox from '@/components/AuthBox';
const AdminPanel = dynamic(() => import('@/components/AdminPanel'), { ssr: false });
const FilterPanel = dynamic(() => import('@/components/FilterPanel'), { ssr: false });
import { DEFAULT_FILTERS, activeFilterCount, applyFilters, type Filters } from '@/lib/filters';
import AuthProvider, { useAuth } from '@/components/AuthProvider';
import AppNav from '@/components/nav/AppNav';
import { DirtyProvider, useDirty } from '@/components/DirtyContext';
import { DEPTH_LEGEND_GRADIENT, DEPTH_STOPS } from '@/lib/depth';
import ActivityChips from '@/components/ActivityChips';
import { ACTIVITY_VALUES } from '@/lib/activities';

// The provider makes "who is logged in" available to everything inside
export default function MapApp() {
  return (
    <AuthProvider>
      <DirtyProvider>
        <MapView />
      </DirtyProvider>
    </AuthProvider>
  );
}

function MapView() {
  const { user, isAdmin, isVerified, schoolIds, activities, setActivities } = useAuth();
  const { isDirty } = useDirty();
  const [spots, setSpots] = useState<Spot[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [mode, setMode] = useState<Mode>({ type: 'idle' });
  const [routes, setRoutes] = useState<BoatRoute[]>([]);
  const [routesVersion, setRoutesVersion] = useState(0);
  const [depthMap, setDepthMap] = useState(false);
  const [view3d, setView3d] = useState(false);
  const [look, setLook] = useState<MapLook>('adventure');
  const [fish, setFish] = useState(true);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [depthLines, setDepthLines] = useState(false);
  const [windHour, setWindHour] = useState(0);
  const [moving, setMoving] = useState<{ kind: 'spot' | 'school'; id: string } | null>(null);
  const [imperial, setImperial] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('dv-map-style');
      if (saved === 'classic' || saved === 'night' || saved === 'chart') setLook(saved);
      if (localStorage.getItem('dv-fish') === 'off') setFish(false);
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
  const [linkQuery, setLinkQuery] = useState(''); // /map?q=reef from the search on the start page
  const [linkSpot, setLinkSpot] = useState<string | null>(null);
  const [linkSchool, setLinkSchool] = useState<string | null>(null);
  const [linkFavourites, setLinkFavourites] = useState(false);
  const [linkActivity, setLinkActivity] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setLinkQuery((params.get('q') ?? '').slice(0, 60));
    setLinkSpot(params.get('spot'));
    setLinkSchool(params.get('school'));
    setLinkFavourites(params.get('favourites') === '1');
    setLinkActivity(params.get('activity')); // /map?activity=hiking from the start page
  }, []);

  useEffect(() => {
    if (!linkActivity) return;
    if (ACTIVITY_VALUES.includes(linkActivity)) setActivities([linkActivity]);
    setLinkActivity(null);
  }, [linkActivity, setActivities]);

  useEffect(() => {
    if (!linkSpot || spots.length === 0) return;
    if (spots.some((s) => s.id === linkSpot)) setSelected({ kind: 'spot', id: linkSpot });
    setLinkSpot(null);
  }, [linkSpot, spots]);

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
        alert(j.error ?? 'Could not move it.');
        return false;
      }
      const upd = <T extends { id: string }>(arr: T[]) => arr.map((x) => (x.id === id ? { ...x, lat: j.lat ?? lat, lng: j.lng ?? lng } : x));
      if (kind === 'spot') setSpots((prev) => upd(prev));
      else setSchools((prev) => upd(prev));
      setMoving(null);
      return true;
    } catch {
      alert('Could not move it. Please check your connection.');
      return false;
    }
  }

  function handleCreated(kind: 'spot' | 'school', created: Spot | School) {
    if (kind === 'spot') setSpots((prev) => [...prev, created as Spot]);
    else setSchools((prev) => [...prev, created as School]);
    setMode({ type: 'idle' });
    setSelected({ kind, id: created.id });
  }

  function startPlace(kind: 'spot' | 'school') {
    setSelected(null);
    setMode({ type: 'place', kind, at: null });
  }

  // click on the empty map closes the panel (and asks first if there is unsaved input)
  const handleBackgroundClick = useCallback(() => {
    if (!selected) return;
    if (isDirty() && !window.confirm('You have unsaved changes. Close this panel anyway?')) return;
    setSelected(null);
  }, [selected, isDirty]);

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
      hint = user ? 'Please confirm your email to edit spots.' : 'Log in to edit this spot.';
    } else {
      canEdit = schoolIds.includes(selected.id);
      hint = 'Only staff of this school (and admins) can edit this page.';
    }
  }

  const canAddSpot = isAdmin || isVerified;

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
        overlay={overlay}
        depthLines={depthLines && showDepthFilter}
        windHour={windHour}
        imperial={imperial}
        movable={mode.type === 'idle' ? moving : null}
        onMove={handleMove}
        onSelect={setSelected}
        onMapClick={handleMapClick}
        onBackgroundClick={handleBackgroundClick}
      />

      <AppNav />

      {/* ---------- top: search, filters, activities, login ---------- */}
      <div className="dv-maptop">
        {mode.type === 'idle' && !selected && (
          <div className="dv-maptop-find">
            <Link href="/" className="dv-maplogo" aria-label="DiveING, start page">
              <Logo word={false} size={26} />
            </Link>
            <MapSearch key={linkQuery} start={linkQuery} spots={spots} schools={schools} onSelect={setSelected} />
            <button onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen} aria-label={`Filters${filterCount > 0 ? `, ${filterCount} active` : ''}`} className="dv-mapbtn dv-filterbtn">
              <Glyph name="filter" size={21} />
              {filterCount > 0 && <span>{filterCount}</span>}
            </button>
            {filtersOpen && (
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
        )}
        <AuthBox className="dv-mapauth" onOpenAdmin={() => setAdminOpen(true)} />
        {/* favourite activities: only these are shown on the map (and in the feed) */}
        {mode.type === 'idle' && !selected && (
          <div className="dv-maptop-acts">
            <ActivityChips value={activities} onChange={setActivities} compact />
          </div>
        )}
      </div>

      {/* ---------- what to do next, while moving, placing or drawing ---------- */}
      {(moving || mode.type !== 'idle') && (
        <div className="dv-hint" role="status">
          {moving && <span>Drag the pin to the new place. It saves when you let go.</span>}
          {mode.type === 'place' && (
            <span>{mode.at ? 'Click the map to move the pin' : `Click on the map to place the new ${mode.kind === 'spot' ? 'spot' : 'school, rental or shop'}`}</span>
          )}
          {mode.type === 'route' && <span>Drawing a boat route: click along the water to add points</span>}
          {(moving || mode.type === 'place') && (
            <button onClick={() => (moving ? setMoving(null) : setMode({ type: 'idle' }))}>Cancel</button>
          )}
        </div>
      )}

      {/* ---------- bottom right: layers, adding pins, depth scale ---------- */}
      <div className="dv-mapside">
        {depthMap && showDepthFilter && (
          <div className="dv-depthscale">
            <b>Depth in metres</b>
            <div style={{ background: DEPTH_LEGEND_GRADIENT }} />
            <p className="flex justify-between">
              {DEPTH_STOPS.map((s, i) => (
                <span key={s.depth}>
                  {s.depth}
                  {i === DEPTH_STOPS.length - 1 ? '+' : ''}
                </span>
              ))}
            </p>
            <small>Rough overview from global data (about 450 m grid). Not for dive planning or navigation. Data: GEBCO, ETOPO1.</small>
          </div>
        )}
        <MapSettings value={{ look, fish, depth: depthMap, depthLines, view3d, overlay, windHour }} onChange={changeSettings} showDepth={showDepthFilter} />
        {mode.type === 'idle' && isAdmin && (
          <button onClick={() => startPlace('school')} className="dv-mapbtn">
            <Glyph name="plus" size={20} width={2.6} />
            Add school or shop
          </button>
        )}
        {mode.type === 'idle' && canAddSpot && (
          <button onClick={() => startPlace('spot')} className="dv-mapbtn dv-mapbtn-main">
            <Glyph name="plus" size={20} width={2.6} />
            Add spot
          </button>
        )}
      </div>

      {isAdmin && adminOpen && <AdminPanel onClose={() => setAdminOpen(false)} />}

      {mode.type === 'place' && mode.at && (
        <CreatePanel
          key={`new-${mode.kind}`}
          kind={mode.kind}
          at={mode.at}
          isAdmin={isAdmin}
          defaultActivity={activities[0] ?? 'diving'}
          onCancel={() => setMode({ type: 'idle' })}
          onCreated={handleCreated}
        />
      )}

      {mode.type !== 'place' && selected && item && (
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
        />
      )}
    </div>
  );
}
