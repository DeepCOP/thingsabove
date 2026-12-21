import type { PlanOnlyModeState } from '@/src/lib/planOnlyMode';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';

/**
 * The plan-only view for the signed-in account, or null when the full app is shown.
 * Plan-only view is tied to the account that accepted the invite, so another
 * account signing in on the same device sees the full app.
 */
export function usePlanOnlyMode(): PlanOnlyModeState | null {
  const { session } = useAuth();
  const planOnly = useAppStore((state) => state.planOnly);
  const userId = session?.user?.id;

  return planOnly && userId && planOnly.userId === userId ? planOnly : null;
}
