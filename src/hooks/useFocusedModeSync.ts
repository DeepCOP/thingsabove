import { supabase } from '@/src/lib/supabaseClient';
import NetInfo from '@react-native-community/netinfo';
import { useAuth } from '@/src/state/AuthContext';
import { sameFocusedModeValues } from '@/src/lib/focusedMode';
import { useAppStore } from '@/src/state/useAppStore';
import { useEffect } from 'react';
import { AppState } from 'react-native';

const FOREIGN_KEY_VIOLATION = '23503';

export function useFocusedModeSync() {
  const { session } = useAuth();
  const userId = session?.user?.id;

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
            useAppStore.getState().applyRemoteFocusedMode(userId, {
              enabled: data?.focused_mode ?? false,
              progressId: data?.focused_progress_id ?? null,
            });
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
