// The mark: a waterline with a peak above and its mirror below. Takes the text colour.
export default function Logo({ word = true, size = 28 }: { word?: boolean; size?: number }) {
  return (
    <span className="dv-mark">
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
        <path d="M3 14.500 12 3l5 6.500L20 6l9 8.500H3Z" fill="currentColor" />
        <path d="M3 18.500h26L20.500 25 17 21.500 12 29 3 18.500Z" fill="#ff5a1f" />
      </svg>
      {word && <span>DiveING</span>}
    </span>
  );
}
