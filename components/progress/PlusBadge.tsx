import { tr } from '@/lib/i18n';
// Small gold "Plus" pill next to the name of a DiveING Plus member
export default function PlusBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`dv-plus-badge ${className}`} title={tr('DiveING Plus member')}>
      {tr('✦ PLUS')}
    </span>
  );
}
