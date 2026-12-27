'use client';

import { setMotionWanted, usePrefersReducedMotion, useSystemReducedMotion } from '@/components/landing/hooks';

// Only there when the system asks for less motion: the visitor can start the animation anyway, and stop it again.
export default function MotionButton() {
  const system = useSystemReducedMotion();
  const still = usePrefersReducedMotion();
  if (!system) return null;
  return (
    <button type="button" className="lp-motion" onClick={() => setMotionWanted(still)}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d={still ? 'M7 4.5v15l12.5-7.5z' : 'M6 5h4.2v14H6zM13.8 5H18v14h-4.2z'} />
      </svg>
      {still ? 'Play animation' : 'Pause animation'}
    </button>
  );
}
