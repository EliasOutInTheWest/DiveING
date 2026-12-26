import Link from 'next/link';
import Logo from '@/components/nav/Logo';

export default function LandingNav() {
  return (
    <header className="lp-top">
      <Link href="/" aria-label="DiveING, start page">
        <Logo />
      </Link>
    </header>
  );
}
