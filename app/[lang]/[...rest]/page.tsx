import { notFound } from 'next/navigation';

// every address that does not exist: shows not-found.tsx, with the navigation and in the right language
export default function Rest() {
  notFound();
}
