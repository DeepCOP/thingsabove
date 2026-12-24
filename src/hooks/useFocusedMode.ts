import {
  DEFAULT_FOCUSED_MODE_SETTINGS,
  getFocusedHomeHref,
  type FocusedModeSettings,
} from '@/src/lib/focusedMode';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';
import { useRouter, type Router } from 'expo-router';
import { useCallback } from 'react';

export type FocusedModeState = {
  userId: string | undefined;
  settings: FocusedModeSettings;
  enabled: boolean;
  progressId: string | null;
};

export function useFocusedMode(): FocusedModeState {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const stored = useAppStore((state) => (userId ? state.focusedMode[userId] : undefined));
  const settings = stored ?? DEFAULT_FOCUSED_MODE_SETTINGS;
  const enabled = !!userId && settings.enabled;

  return { userId, settings, enabled, progressId: enabled ? settings.progressId : null };
}

/**
 * Switching modes resets navigation so only the right screens remain: back
 * can never return to screens of the other mode.
 */
export const resetToFocusedPlan = (router: Router, progressId: string) => {
  if (router.canDismiss()) router.dismissAll();
  router.replace(getFocusedHomeHref(progressId));
};

/** With `stayOnProgressId`, that plan stays open above the Plans tab. */
export const resetToFullApp = (router: Router, stayOnProgressId?: string | null) => {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/app/(tabs)/PlansTab');
  if (stayOnProgressId) router.push(getFocusedHomeHref(stayOnProgressId));
};

export function useFocusedModeNavigation() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const updateFocusedMode = useAppStore((state) => state.updateFocusedMode);

  const openFocusedPlan = useCallback(
    (progressId: string) => {
      if (!userId) return;
      updateFocusedMode(userId, { enabled: true, progressId });
      resetToFocusedPlan(router, progressId);
    },
    [router, updateFocusedMode, userId],
  );

  /** Turns focused mode off. With `stayOnProgressId`, that plan stays open above the Plans tab. */
  const openFullApp = useCallback(
    (stayOnProgressId?: string | null) => {
      if (!userId) return;
      updateFocusedMode(userId, { enabled: false });
      resetToFullApp(router, stayOnProgressId);
    },
    [router, updateFocusedMode, userId],
  );

  return { openFocusedPlan, openFullApp };
}
