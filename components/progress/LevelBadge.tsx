import { levelTitle } from '@/lib/progress';
import { tr } from '@/lib/i18n';

// Small "Lv 8" chip, colour depends on the rank
export default function LevelBadge({ level, className = '' }: { level: number; className?: string }) {
  const r = levelTitle(level);
  return (
    <span
      title={tr('{title}, level {level}', { title: r.title, level })}
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-extrabold leading-none ${className}`}
      style={{ background: `linear-gradient(135deg, ${r.color}, #ffffffcc)`, color: '#041018' }}
    >
      {tr('Lv {level}', { level })}
    </span>
  );
}
