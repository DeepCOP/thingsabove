import { useMyPlanProgressPlans } from '@/src/hooks/usePlanProgress';
import {
  DEFAULT_FOCUSED_MODE_SETTINGS,
  getFocusedHomeHref,
  pickFocusedProgress,
  type FocusedModeSettings,
} from '@/src/lib/focusedMode';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';
import { useIsRestoring } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';

export type FocusedModeState = {
  userId: string | undefined;
  settings: FocusedModeSettings;
  enabled: boolean;
  homeProgressId: string | null;
  resolving: boolean;
};

export function useFocusedMode(): FocusedModeState {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const stored = useAppStore((state) => (userId ? state.focusedMode[userId] : undefined));
  const settings = stored ?? DEFAULT_FOCUSED_MODE_SETTINGS;
  const updateFocusedMode = useAppStore((state) => state.updateFocusedMode);
  const enabled = !!userId && settings.enabled && !!settings.planId;
  const plansQuery = useMyPlanProgressPlans(enabled ? userId : undefined);
  const isRestoring = useIsRestoring();

  const picked =
    enabled && settings.planId && plansQuery.data
      ? pickFocusedProgress(plansQuery.data, settings.planId, settings.progressId)
      : null;

  let homeProgressId: string | null = null;
  if (enabled) {
    if (picked) {
      homeProgressId = picked.progress_id;
    } else if (!plansQuery.isSuccess || plansQuery.isFetching) {
      // Until the list is current (offline, or a run was just created) trust the saved run.
      homeProgressId = settings.progressId;
    }
  }

  const resolving =
    enabled && !homeProgressId && (isRestoring || plansQuery.fetchStatus === 'fetching');

  const pickedProgressId = picked?.progress_id ?? null;
  useEffect(() => {
    if (userId && enabled && pickedProgressId && pickedProgressId !== settings.progressId) {
      updateFocusedMode(userId, { progressId: pickedProgressId });
    }
  }, [enabled, pickedProgressId, settings.progressId, updateFocusedMode, userId]);

  return { userId, settings, enabled, homeProgressId, resolving };
}

/** Turning focused mode on or off resets navigation so only the right screens remain. */
export function useFocusedModeNavigation() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const updateFocusedMode = useAppStore((state) => state.updateFocusedMode);

  const openFocusedPlan = useCallback(
    (planId: string, progressId: string) => {
      if (!userId) return;
      updateFocusedMode(userId, { enabled: true, planId, progressId });
      if (router.canDismiss()) router.dismissAll();
      router.replace(getFocusedHomeHref(progressId));
    },
    [router, updateFocusedMode, userId],
  );

  /** Turns focused mode off. With `stayOnProgressId`, that plan stays open above the Plans tab. */
  const openFullApp = useCallback(
    (stayOnProgressId?: string) => {
      if (!userId) return;
      updateFocusedMode(userId, { enabled: false });
      if (router.canDismiss()) router.dismissAll();
      router.replace('/app/(tabs)/PlansTab');
      if (stayOnProgressId) router.push(getFocusedHomeHref(stayOnProgressId));
    },
    [router, updateFocusedMode, userId],
  );

  return { openFocusedPlan, openFullApp };
}
