// The filled heart, takes the text colour
export default function Heart({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className} style={{ flex: 'none' }}>
      <path d="M12 20.6C6.2 16 2.8 12.8 2.8 8.9 2.8 6.1 5 4 7.6 4c1.8 0 3.4 1 4.4 2.6C13 5 14.6 4 16.4 4 19 4 21.2 6.1 21.2 8.9c0 3.9-3.4 7.1-9.2 11.7Z" fill="currentColor" />
    </svg>
  );
}
