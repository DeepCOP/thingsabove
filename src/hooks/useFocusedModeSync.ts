import { supabase } from '@/src/lib/supabaseClient';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from '@/src/state/AuthContext';
import { resetToFocusedPlan, resetToFullApp } from '@/src/hooks/useFocusedMode';
import {
  DEFAULT_FOCUSED_MODE_SETTINGS,
  sameFocusedModeValues,
  type FocusedModeValues,
} from '@/src/lib/focusedMode';
import { useAppStore } from '@/src/state/useAppStore';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

const FOREIGN_KEY_VIOLATION = '23503';

const isUninterruptible = (pathname: string) =>
  pathname === '/app' ||
  pathname === '/app/onboarding' ||
  pathname === '/app/signin' ||
  pathname === '/app/signup' ||
  pathname === '/app/confirm-email' ||
  pathname.startsWith('/app/invite/') ||
  /^\/app\/devotional_detail\/[^/]+\/(invite|invitation)$/.test(pathname);

/** Moves to the screens of the mode another device switched to, as switching here would. */
const followRemoteChange = (
  before: FocusedModeValues,
  after: FocusedModeValues,
  pathname: string,
) => {
  if (!before.enabled && !after.enabled) return;
  if (isUninterruptible(pathname)) return;

  if (!after.enabled) {
    resetToFullApp(router, before.progressId);
  } else if (after.progressId) {
    resetToFocusedPlan(router, after.progressId);
  } else {
    // Focused Mode with no plan: the home screen shows the "no plan" message.
    resetToFullApp(router);
  }
};

export function useFocusedModeSync() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let running = false;
    let again = false;

    const sync = async () => {
      // Persisted edits must be loaded first, or a server read could overwrite unsent ones.
      if (stopped || !useAppStore.persist.hasHydrated()) return;
      if (running) {
        again = true;
        return;
      }
      running = true;

      try {
        const local = useAppStore.getState().focusedMode[userId];

        if (local && local.revision !== local.syncedRevision) {
          const sentRevision = local.revision;
          const sent = { enabled: local.enabled, progressId: local.progressId };

          if (!sameFocusedModeValues(local.server, sent)) {
            // Every account has a profile row (created at sign-up), so an update is enough.
            const { error } = await supabase
              .from('profiles')
              .update({ focused_mode: sent.enabled, focused_progress_id: sent.progressId })
              .eq('id', userId);
            if (error?.code === FOREIGN_KEY_VIOLATION) {
              if (!stopped) useAppStore.getState().updateFocusedMode(userId, { progressId: null });
              return;
            }
            if (error) throw error;
          }
          if (!stopped) useAppStore.getState().markFocusedModeSynced(userId, sentRevision, sent);
        } else {
          const { data, error } = await supabase
            .from('profiles')
            .select('focused_mode, focused_progress_id')
            .eq('id', userId)
            .maybeSingle();
          if (error) throw error;
          if (!stopped) {
            const store = useAppStore.getState();
            const before = store.focusedMode[userId] ?? DEFAULT_FOCUSED_MODE_SETTINGS;
            store.applyRemoteFocusedMode(userId, {
              enabled: data?.focused_mode ?? false,
              progressId: data?.focused_progress_id ?? null,
            });
            const after = useAppStore.getState().focusedMode[userId] ?? before;
            if (!sameFocusedModeValues(before, after)) {
              followRemoteChange(before, after, pathnameRef.current);
            }
          }
        }
      } catch (error) {
        // Unsent edits stay queued in the persisted store and are retried later.
        console.warn('Unable to sync focused mode settings:', error);
      } finally {
        running = false;
        if (again && !stopped) {
          again = false;
          void sync();
        }
      }
    };

    const stopHydration = useAppStore.persist.onFinishHydration(() => void sync());
    const unsubscribe = useAppStore.subscribe((next, previous) => {
      if (next.focusedMode[userId]?.revision !== previous.focusedMode[userId]?.revision) {
        void sync();
      }
    });
    const appSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    const stopNetwork = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) void sync();
    });
    void sync();

    return () => {
      stopped = true;
      stopHydration();
      unsubscribe();
      appSubscription.remove();
      stopNetwork();
    };
  }, [userId]);
}
