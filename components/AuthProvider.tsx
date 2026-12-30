'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { cleanActivities, readStoredActivities, storeActivities } from '@/lib/activities';
import { checkProgress } from '@/lib/progress';
import { NO_ACCESS, fetchQuota, type Access, type Quota } from '@/lib/billing';
import ProgressToaster from '@/components/progress/ProgressToaster';
import { useLang } from '@/components/i18n/LangProvider';

// 'off' = the database update 25-approval-guests-review-likes.sql was not run yet: everything works like before
export type ApprovalMode = 'off' | 'all' | 'guests';

type AuthData = {
  user: User | null;
  username: string | null;
  isAdmin: boolean;
  isVerified: boolean; // email confirmed
  schoolIds: string[]; // schools this user is staff of
  activities: string[]; // favourite activities, empty = show everything
  access: Access; // plan: free account, Plus (trial / paid) or admin
  isPlus: boolean; // DiveING Plus (trial or paid) or admin
  quota: Quota | null; // monthly upload limit of free accounts
  canPostMedia: boolean; // may post a photo or video right now (Plus, admin, or uploads left this month)
  approval: ApprovalMode; // whose posts wait for an admin
  pendingCount: number; // admins: how many posts wait
  loading: boolean;
};

type AuthState = AuthData & {
  guestPosts: boolean; // may visitors post without an account?
  postsWait: boolean; // does a post of THIS person wait for an admin first?
  refresh: () => Promise<void>;
  setActivities: (next: string[]) => Promise<void>; // saves to the profile (or to this browser when logged out)
};

const initial: AuthData = {
  user: null,
  username: null,
  isAdmin: false,
  isVerified: false,
  schoolIds: [],
  activities: [],
  access: NO_ACCESS,
  isPlus: false,
  quota: null,
  canPostMedia: false,
  approval: 'off',
  pendingCount: 0,
  loading: true,
};

const AuthContext = createContext<AuthState>({ ...initial, guestPosts: false, postsWait: false, refresh: async () => {}, setActivities: async () => {} });

// Use this in any component: const { user, username, isAdmin, isVerified, schoolIds, activities, refresh } = useAuth();
export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }: { children: ReactNode }) {
  useLang();
  const [state, setState] = useState<AuthData>(initial);

  // what the person chose in this visit: a slower answer of the database must not take it back
  const picked = useRef<{ uid: string; list: string[] } | null>(null);

  const loadPending = useCallback(async () => {
    const { data } = await supabase.rpc('admin_pending_count');
    setState((prev) => ({ ...prev, pendingCount: Number(data ?? 0) }));
  }, []);

  const load = useCallback(async (user: User | null) => {
    const modeQuery = supabase.rpc('approval_mode').then(({ data, error }): ApprovalMode => (error ? 'off' : data === 'guests' ? 'guests' : 'all'));
    if (!user) {
      setState({ ...initial, activities: readStoredActivities(), loading: false });
      const approval = await modeQuery;
      setState((prev) => (prev.user ? prev : { ...prev, approval }));
      return;
    }
    const [profileRes, adminRes, memberRes, accessRes, quota, approval] = await Promise.all([
      supabase.from('profiles').select('username,activities').eq('id', user.id).maybeSingle(),
      supabase.rpc('is_admin'),
      supabase.from('school_members').select('school_id,role').eq('user_id', user.id),
      supabase.rpc('my_access'), // needs subscription.sql
      fetchQuota(), // needs plus.sql
      modeQuery,
    ]);
    // before schools-pro.sql the "role" column does not exist: then every member counts as staff
    let members = memberRes.data as { school_id: string; role?: string }[] | null;
    if (memberRes.error) {
      const r2 = await supabase.from('school_members').select('school_id').eq('user_id', user.id);
      members = r2.data as { school_id: string }[] | null;
    }
    const access: Access = accessRes.error || !accessRes.data ? { ...NO_ACCESS, registered: true } : (accessRes.data as Access);
    // if the database update (activities.sql) was not run yet, still load the username
    let profile = profileRes.data as { username: string; activities?: unknown } | null;
    if (profileRes.error) {
      const { data } = await supabase.from('profiles').select('username').eq('id', user.id).maybeSingle();
      profile = data as { username: string } | null;
    }
    const isAdmin = adminRes.data === true;
    const isPlus = isAdmin || access.can_post_media === true;
    setState({
      user,
      username: profile?.username ?? null,
      isAdmin,
      isVerified: !!user.email_confirmed_at,
      schoolIds: (members ?? []).filter((r) => !r.role || r.role === 'admin').map((r) => r.school_id),
      activities: picked.current?.uid === user.id ? picked.current.list : cleanActivities(profile?.activities),
      access,
      isPlus,
      quota,
      canPostMedia: isPlus || (quota ? (quota.remaining ?? 0) > 0 : false),
      approval,
      pendingCount: 0,
      loading: false,
    });
    if (isAdmin && approval !== 'off') void loadPending();
  }, [loadPending]);

  // reload username / roles, e.g. after the profile was edited
  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await load(data.session?.user ?? null);
  }, [load]);

  // after an upload: look at the monthly limit again
  useEffect(() => {
    const onQuota = () => {
      fetchQuota().then((quota) => {
        if (!quota) return;
        setState((prev) => ({ ...prev, quota, canPostMedia: prev.isPlus || (quota.remaining ?? 0) > 0 }));
      });
    };
    window.addEventListener('dv-quota', onQuota);
    return () => window.removeEventListener('dv-quota', onQuota);
  }, []);

  // admins: keep the number of waiting posts fresh (after a decision, and when they come back to the tab)
  const watchPending = state.isAdmin && state.approval !== 'off';
  useEffect(() => {
    if (!watchPending) return;
    const onFocus = () => document.visibilityState === 'visible' && void loadPending();
    window.addEventListener('dv-pending', loadPending);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('dv-pending', loadPending);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [watchPending, loadPending]);

  // choose favourite activities: shown at once, then saved
  const uid = state.user?.id;
  const setActivities = useCallback(
    async (next: string[]) => {
      const clean = cleanActivities(next);
      setState((prev) => ({ ...prev, activities: clean }));
      if (!uid) {
        storeActivities(clean);
        return;
      }
      picked.current = { uid, list: clean };
      const { error } = await supabase.from('profiles').update({ activities: clean }).eq('id', uid);
      if (error) {
        console.error('activities error:', error.message);
        // the database does not know the newer activities yet (26-more-activities.sql): keep the choice for this visit
        if (error.code === '23514') return;
        picked.current = null;
        await refresh(); // go back to what is really saved
      }
    },
    [uid, refresh]
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session?.user ?? null));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // run outside the auth callback to avoid blocking the auth client
      setTimeout(() => load(session?.user ?? null), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  // hand out achievements earned while away (new followers, likes), at most every 10 minutes
  useEffect(() => {
    if (!uid) return;
    try {
      const last = Number(window.sessionStorage.getItem('dv-progress-sync') ?? 0);
      if (Date.now() - last < 10 * 60 * 1000) return;
      window.sessionStorage.setItem('dv-progress-sync', String(Date.now()));
    } catch {
      // no storage: just sync
    }
    const t = window.setTimeout(() => void checkProgress(), 2500);
    return () => window.clearTimeout(t);
  }, [uid]);

  const value = useMemo(
    () => ({
      ...state,
      guestPosts: state.approval !== 'off',
      postsWait: state.approval === 'all' && !state.isAdmin,
      refresh,
      setActivities,
    }),
    [state, refresh, setActivities]
  );
  return (
    <AuthContext.Provider value={value}>
      {children}
      <ProgressToaster />
    </AuthContext.Provider>
  );
}
