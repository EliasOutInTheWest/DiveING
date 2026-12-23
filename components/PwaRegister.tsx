'use client';

import { useEffect } from 'react';

// Registers the service worker (only on the live site) so the app can be installed and loads faster.
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
