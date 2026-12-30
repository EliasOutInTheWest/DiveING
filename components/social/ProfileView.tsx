'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { activityOf, deepColor } from '@/lib/activities';
import { certLabel } from '@/lib/certs';
import { displayName, getProfile, type PublicProfile } from '@/lib/people';
import Glyph from '@/components/Glyph';
import Avatar from '@/components/social/Avatar';
import FollowButton from '@/components/social/FollowButton';
import FollowList from '@/components/social/FollowList';
import PostGrid from '@/components/social/PostGrid';
import GearList from '@/components/social/GearList';
import Favourites from '@/components/social/Favourites';
import MySubmissions from '@/components/social/MySubmissions';
import LevelBadge from '@/components/progress/LevelBadge';
import LevelCard from '@/components/progress/LevelCard';
import Achievements from '@/components/progress/Achievements';
import Showcase from '@/components/progress/Showcase';
import PlusBadge from '@/components/progress/PlusBadge';
import { supabase } from '@/lib/supabase';
import { checkProgress, getProgress, type Progress } from '@/lib/progress';
import { locale, tr, trn } from '@/lib/i18n';
import { useLang } from '@/components/i18n/LangProvider';

type Tab = 'posts' | 'achievements' | 'gear' | 'favourites';

// Steps that make a profile feel complete (only shown on your own profile)
function checklist(p: PublicProfile) {
  return [
    { done: !!p.avatar_url, text: tr('Add a profile picture'), href: '/settings' },
    { done: !!p.bio?.trim(), text: tr('Write a short bio'), href: '/settings' },
    { done: (p.activities ?? []).length > 0, text: tr('Choose your favourite activities'), href: '/settings' },
    { done: p.post_count > 0, text: tr('Post your first photo or video'), href: '/feed' },
    { done: p.following_count >= 3, text: tr('Follow 3 people'), href: '/people' },
  ];
}

export default function ProfileView({ username }: { username: string }) {
  useLang();
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  const [tab, setTab] = useState<Tab>('posts');
  const [list, setList] = useState<'followers' | 'following' | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [showcaseError, setShowcaseError] = useState('');

  const uid = user?.id;
  const load = useCallback(async () => {
    const { data, error } = await getProfile(username);
    if (error) return setState('error');
    if (!data) return setState('missing');
    setProfile(data);
    setState('ok');
  }, [username]);

  useEffect(() => {
    if (authLoading) return;
    setState('loading');
    setTab('posts');
    load();
  }, [load, authLoading, uid]);

  // XP + achievements of this profile (on your own profile: also hand out new ones)
  const profileId = profile?.id;
  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    (async () => {
      const p = uid === profileId ? ((await checkProgress()) ?? (await getProgress(profileId))) : await getProgress(profileId);
      if (!cancelled) setProgress(p);
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId, uid]);

  async function saveShowcase(next: string[]) {
    if (!progress || !profileId) return;
    const before = progress.showcase ?? [];
    setShowcaseError('');
    setProgress({ ...progress, showcase: next }); // shown at once, then saved
    const { error } = await supabase.from('profiles').update({ showcase: next }).eq('id', profileId);
    if (error) {
      console.error('showcase error:', error.message);
      setProgress((p) => (p ? { ...p, showcase: before } : p));
      setShowcaseError(tr(error.message));
    }
  }

  if (state === 'loading' || authLoading) return <p className="py-16 text-center text-sm text-gray-500">{tr('Loading…')}</p>;
  if (state === 'error')
    return <p className="py-16 text-center text-sm text-red-600">{tr('Could not load this profile right now. Try again in a moment.')}</p>;
  if (state === 'missing' || !profile)
    return (
      <div className="py-16 text-center">
        <p className="font-semibold">{tr('No one is called @{username}.', { username })}</p>
        <Link href="/people" className="mt-2 inline-block text-sm text-sky-700 hover:underline">
          {tr('Search for people')}
        </Link>
      </div>
    );

  const isMe = uid === profile.id;
  const acts = profile.activities ?? [];
  const steps = isMe ? checklist(profile) : [];
  const doneCount = steps.filter((s) => s.done).length;
  const hasDiving = profile.cert_level || profile.dive_count != null;

  const setFollowing = (next: boolean) =>
    setProfile((p) =>
      p && p.is_following !== next ? { ...p, is_following: next, follower_count: p.follower_count + (next ? 1 : -1) } : p
    );

  const stat = (value: number, label: string, onClick?: () => void) => {
    const inner = (
      <>
        <span className="block text-xl font-extrabold leading-tight">{value}</span>
        <span className="text-xs text-gray-500">{label}</span>
      </>
    );
    return onClick ? (
      <button onClick={onClick} className="dv-stat rounded-2xl px-5 py-2 text-center">
        {inner}
      </button>
    ) : (
      <div className="dv-stat rounded-2xl px-5 py-2 text-center">{inner}</div>
    );
  };

  return (
    <div>
      <div className="dv-glass dv-pop overflow-hidden rounded-3xl">
        {/* one drawn place per chosen activity */}
        <div className="dv-banner" aria-hidden="true">
          {[...new Set(acts.length > 0 ? acts : ['diving', 'hiking'])].slice(0, 4).map((w) => (
            <i key={w} style={{ backgroundImage: `url(/art/world-${w}.svg)` }} />
          ))}
        </div>

        <div className="px-4 pb-4 sm:px-6">
          <div className="relative z-10 -mt-10 flex items-end justify-between gap-3">
            <Avatar name={profile.username} path={profile.avatar_url} size={88} className="dv-avatar-ring" plus={profile.is_plus} />
            <div className="flex items-center gap-2 pb-1">
              {isMe ? (
                <>
                  <Link href="/logbook" className="rounded-full border border-gray-300 bg-gray-50 px-4 py-1.5 text-sm font-semibold hover:bg-gray-200">
                    {tr('Logbook')}
                  </Link>
                  <Link href="/settings" className="rounded-full border border-gray-300 bg-gray-50 px-4 py-1.5 text-sm font-semibold hover:bg-gray-200">
                    {tr('Edit profile')}
                  </Link>
                </>
              ) : (
                <>
                  <FollowButton targetId={profile.id} following={profile.is_following} onChange={setFollowing} />
                  {user && <Link href={`/chat?with=${profile.username}`} className="rounded-full border border-sky-600 px-3.5 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-50">{tr('Message')}</Link>}
                </>
              )}
            </div>
          </div>

          <h1 className="dv-title mt-3 flex flex-wrap items-center gap-2 text-2xl leading-tight">
            {displayName(profile)}
            {profile.is_plus && <PlusBadge />}
            {progress && <LevelBadge level={progress.level} />}
            {progress && <Showcase codes={progress.showcase ?? []} size={28} plus={profile.is_plus} />}
          </h1>
          <p className="text-sm text-gray-500">
            @{profile.username}
            {profile.follows_me && !isMe && (
              <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">{tr('Follows you')}</span>
            )}
          </p>

          {profile.bio && <p className="mt-3 whitespace-pre-line text-sm">{profile.bio}</p>}

          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            {profile.location && <span className="inline-flex items-center gap-1"><Glyph name="pin" size={14} /> {profile.location}</span>}
            {hasDiving && (
              <span className="inline-flex items-center gap-1">
                <Glyph name="diving" size={14} /> {profile.cert_level ? certLabel(profile.cert_level) : tr('Diver')}
                {profile.cert_agency ? ` (${tr(profile.cert_agency)})` : ''}
                {profile.dive_count != null ? ` · ${trn('{n} dive', '{n} dives', profile.dive_count)}` : ''}
              </span>
            )}
            <span>{tr('Joined {x}', { x: new Date(profile.created_at).toLocaleDateString(locale(), { month: 'long', year: 'numeric' }) })}</span>
          </p>

          {acts.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {acts.map((a) => {
                const act = activityOf(a);
                return (
                  <span key={a} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ backgroundColor: deepColor(act.color) }}>
                    <Glyph name={act.value} size={14} width={2.3} /> {act.label}
                  </span>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex justify-around border-t border-gray-100 pt-3">
            {stat(profile.post_count, tr('Posts'))}
            {stat(profile.follower_count, tr('Followers'), () => setList('followers'))}
            {stat(profile.following_count, tr('Following'), () => setList('following'))}
          </div>
        </div>
      </div>

      {isMe && doneCount < steps.length && (
        <section className="mt-4 dv-glass dv-rise rounded-3xl p-4" aria-label={tr('Complete your profile')}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-sky-100">{tr('Complete your profile')}</h2>
            <span className="text-xs font-medium text-sky-800">
              {tr('{doneCount} of {steps}', { doneCount, steps: steps.length })}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={steps.length}>
            <div className="h-full rounded-full bg-sky-600 transition-all duration-500" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {steps.map((s) => (
              <li key={s.text} className="flex items-center gap-2">
                <span aria-hidden="true" className={s.done ? 'text-green-400' : 'text-gray-400'}>
                  {s.done ? '✓' : '○'}
                </span>
                {s.done ? (
                  <span className="text-gray-500 line-through">{s.text}</span>
                ) : (
                  <Link href={s.href} className="font-medium text-sky-800 hover:underline">
                    {s.text}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {isMe && <MySubmissions />}

      {progress && (
        <div className="mt-4">
          <LevelCard progress={progress} isMe={isMe} />
        </div>
      )}

      <div role="tablist" className="mt-5 flex border-b border-gray-200">
        {(['posts', 'achievements', 'gear', ...(isMe ? ['favourites'] : [])] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 border-b-2 py-2.5 text-sm font-semibold ${
              tab === t ? 'border-sky-600 text-sky-700' : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t === 'posts' ? tr('Posts') : t === 'achievements' ? tr('Achievements') : t === 'gear' ? tr('Gear') : tr('Favourites')}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {tab === 'achievements' ? (
          progress ? <Achievements progress={progress} isMe={isMe} onShowcase={saveShowcase} error={showcaseError} /> : <p className="py-8 text-center text-sm text-gray-500">{tr('Loading…')}</p>
        ) : tab === 'gear' ? (
          <GearList userId={profile.id} isMe={isMe} />
        ) : tab === 'posts' ? (
          <PostGrid
            userId={profile.id}
            isMe={isMe}
            onCountChange={(d) => setProfile((p) => (p ? { ...p, post_count: Math.max(0, p.post_count + d) } : p))}
          />
        ) : (
          <Favourites userId={profile.id} />
        )}
      </div>

      {list && (
        <FollowList
          userId={profile.id}
          username={profile.username}
          initial={list}
          hidden={!profile.show_follow_lists && !isMe}
          onClose={() => {
            setList(null);
            load(); // counts may have changed while the list was open
          }}
        />
      )}
    </div>
  );
}
