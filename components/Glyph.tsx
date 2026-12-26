import { GLYPHS } from '@/lib/glyphs';

// One drawn icon, takes the text colour. Names: see lib/glyphs.ts
export default function Glyph({ name, size = 20, width = 2, className }: { name: string; size?: number; width?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} style={{ flex: 'none' }}>
      <path d={GLYPHS[name] ?? ''} />
    </svg>
  );
}
