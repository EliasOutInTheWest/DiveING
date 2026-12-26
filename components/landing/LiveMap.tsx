'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import ActivityChips from '@/components/ActivityChips';
import Glyph from '@/components/Glyph';
import { fetchAll } from '@/lib/fetchAll';
import type { MapLook } from '@/lib/mapTheme';
import { SCHOOL_COLUMNS, SPOT_COLUMNS, type BoatRoute, type Mode, type School, type Selection, type Spot } from '@/lib/types';

// The real map with the real spots, as a part of the start page. Loaded when it comes near the screen.
const DiveMap = dynamic(() => import('@/components/DiveMap'), { ssr: false });
const IDLE: Mode = { type: 'idle' };
const NO_ROUTES: BoatRoute[] = [];
const nothing = () => {};

export default function LiveMap() {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [acts, setActs] = useState<string[]>([]);
  const [look, setLook] = useState<MapLook>('adventure');
  const [tilt, setTilt] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (e) => {
        if (!e.some((x) => x.isIntersecting)) return;
        io.disconnect();
        setNear(true);
        void Promise.all([fetchAll<Spot>('spots', SPOT_COLUMNS), fetchAll<School>('schools', SCHOOL_COLUMNS)]).then(([a, b]) => {
          setSpots(a.data);
          setSchools(b.data);
        });
      },
      { rootMargin: '500px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const vSpots = useMemo(() => (acts.length ? spots.filter((s) => acts.includes(s.activity)) : spots), [spots, acts]);
  const vSchools = useMemo(() => (acts.length ? schools.filter((s) => acts.includes(s.activity)) : schools), [schools, acts]);
  const open = useMemo(() => (s: Selection | null) => s && router.push(`/map?${s.kind}=${s.id}`), [router]);

  return (
    <div className="lp-live dv" ref={box}>
      {near && (
        <DiveMap
          spots={spots}
          schools={schools}
          visibleSpots={vSpots}
          visibleSchools={vSchools}
          selected={null}
          routes={NO_ROUTES}
          mode={IDLE}
          depthMap={false}
          terrain3d={tilt}
          look={look}
          fish={false}
          embedded
          onSelect={open}
          onMapClick={nothing}
          onBackgroundClick={nothing}
        />
      )}
      <div className="lp-live-chips">
        <ActivityChips value={acts} onChange={setActs} compact />
      </div>
      <div className="lp-live-tools">
        <button type="button" className="dv-mapbtn" aria-pressed={tilt} onClick={() => setTilt((v) => !v)}>
          <Glyph name="mountain" size={20} /> 3D
        </button>
        <button type="button" className="dv-mapbtn" aria-pressed={look === 'night'} onClick={() => setLook((v) => (v === 'night' ? 'adventure' : 'night'))}>
          <Glyph name="moon" size={19} /> Night
        </button>
      </div>
    </div>
  );
}
