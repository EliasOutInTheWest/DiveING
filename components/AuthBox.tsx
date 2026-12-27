'use client';

import Link from 'next/link';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/AuthProvider';
import AuthForm from '@/components/AuthForm';
import Glyph from '@/components/Glyph';

// how many posts wait for approval
function PendingBadge({ n }: { n: number }) {
  if (n < 1) return null;
  return (
    <span className="ml-1.5 inline-grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold leading-none" style={{ background: '#ffb703', color: '#102a3a' }} title={`${n} waiting for approval`}>
      {n > 99 ? '99+' : n}
    </span>
  );
}

type Props = { onOpenAdmin?: () => void; className?: string };

export default function AuthBox({ onOpenAdmin, className }: Props) {
  const { user, username, isAdmin, loading, pendingCount } = useAuth();

  const [open, setOpen] = useState(false);
  if (loading) return null;

  return (
    <div
      className={`${className ?? 'absolute right-14 top-2.5 z-10'} ${user || !open ? '!rounded-full' : 'rounded'} bg-white p-1.5 text-sm text-gray-900 shadow`}
    >
      {user ? (
        <div className="flex items-center gap-2">
          <Link
            href={username ? `/u/${username}` : '/settings'}
            title="My profile"
            className="max-w-28 truncate pl-2.5 font-semibold hover:underline sm:max-w-40"
          >
            {username ?? user.email}
          </Link>
          <Link href="/settings" title="Profile settings" aria-label="Settings" className="grid h-8 w-8 place-items-center rounded-full border border-gray-300 hover:bg-gray-50">
            <Glyph name="gear" size={17} width={2.2} />
          </Link>
          {isAdmin &&
            (onOpenAdmin ? (
              <button
                onClick={onOpenAdmin}
                className="min-h-8 whitespace-nowrap rounded-full bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Admin menu
                <PendingBadge n={pendingCount} />
              </button>
            ) : (
              <Link href="/map?admin=1" className="flex min-h-8 items-center whitespace-nowrap rounded-full bg-sky-600 px-3 text-xs font-semibold text-white hover:bg-sky-700">
                Admin
                <PendingBadge n={pendingCount} />
              </Link>
            ))}
          <button
            onClick={() => supabase.auth.signOut()}
            className="min-h-8 whitespace-nowrap rounded-full border border-gray-300 px-3 font-medium hover:bg-gray-50"
          >
            Log out
          </button>
        </div>
      ) : open ? (
        <AuthForm onClose={() => setOpen(false)} onDone={() => setOpen(false)} />
      ) : (
        <button onClick={() => setOpen(true)} className="font-medium text-sky-700 hover:underline">
          Log in / Sign up
        </button>
      )}
    </div>
  );
}
