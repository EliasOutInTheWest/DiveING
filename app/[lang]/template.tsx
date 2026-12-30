import { ViewTransition, type ReactNode } from 'react';

// Runs again for every page: the old page fades out while the new one comes in.
// The movement is in globals.css (view-transition). Browsers without it simply switch pages.
export default function Template({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
