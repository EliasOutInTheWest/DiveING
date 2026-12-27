'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

// Phones and computers can ask for less motion (iPhone: Settings > Accessibility > Motion > Reduce Motion).
// Then the start page stands still, until the visitor presses "Play animation" (MotionButton.tsx).
// The choice is kept in this browser, and data-motion="on" on <html> switches the "reduce" rules in the CSS off.
const QUERY = '(prefers-reduced-motion: reduce)';
const KEY = 'diveing-motion';
const listeners = new Set<() => void>();
let wanted: boolean | null = null; // null: not read yet

function motionWanted(): boolean {
  if (wanted === null) {
    try {
      wanted = window.localStorage.getItem(KEY) === 'on';
    } catch {
      wanted = false; // storage can be blocked
    }
    if (wanted) document.documentElement.dataset.motion = 'on';
  }
  return wanted;
}

export function setMotionWanted(on: boolean) {
  wanted = on;
  try {
    if (on) window.localStorage.setItem(KEY, 'on');
    else window.localStorage.removeItem(KEY);
  } catch {
    // then it only counts for this visit
  }
  if (on) document.documentElement.dataset.motion = 'on';
  else delete document.documentElement.dataset.motion;
  listeners.forEach((tell) => tell());
}

function subscribe(tell: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener('change', tell);
  listeners.add(tell);
  return () => {
    query.removeEventListener('change', tell);
    listeners.delete(tell);
  };
}
const no = () => false;

// true when the system asks for less motion, whatever the visitor chose here
export function useSystemReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, no);
}

// true when the page has to stand still
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches && !motionWanted(), no);
}

// true as soon as the element has been on screen once
export function useInView<T extends Element>(threshold = 0.3): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          obs.disconnect();
        }
      },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [seen, threshold]);
  return [ref, seen];
}
