import { tr, trn } from '@/lib/i18n';
// Five stars. With onChange the stars can be clicked (for writing a review).
export default function Stars({
  value,
  onChange,
  size = 'text-base',
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: string;
}) {
  return (
    <span className={`inline-flex ${size}`} aria-label={tr('{value} of 5 stars', { value })}>
      {[1, 2, 3, 4, 5].map((n) => {
        const color = n <= Math.round(value) ? 'text-amber-500' : 'text-gray-300';
        return onChange ? (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={trn('{n} star', '{n} stars', n)}
            className={`${color} leading-none hover:text-amber-400`}
          >
            ★
          </button>
        ) : (
          <span key={n} className={`${color} leading-none`}>
            ★
          </span>
        );
      })}
    </span>
  );
}
