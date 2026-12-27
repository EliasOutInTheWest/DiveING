import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'DiveING – Adventure Map',
    short_name: 'DiveING',
    description: 'Diving, hiking, camping, tennis, volleyball and more: spots, courts, schools, photos and buddies on one map.',
    start_url: '/map',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0a2234',
    theme_color: '#0a2234',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
