import type { InviteLinkSetup } from '@/src/lib/planOnlyMode';
import { useAppStore } from '@/src/state/useAppStore';
import { useEffect } from 'react';

/**
 * Saves the options carried by an opened invite link (plan-only view, Bible
 * version) for its group, so they are still known after sign-in, sign-up and
 * onboarding. A link for the same group without options clears them.
 */
export function useRememberInviteLinkSetup(
  groupId: string | undefined,
  setup: InviteLinkSetup | null,
) {
  const planOnly = setup?.planOnly ?? false;
  const versionId = setup?.versionId ?? null;

  useEffect(() => {
    if (!groupId) return;
    const { pendingInviteSetup, setPendingInviteSetup, clearPendingInviteSetup } =
      useAppStore.getState();

    if (planOnly || versionId) {
      setPendingInviteSetup({ groupId, planOnly, versionId, savedAt: new Date().toISOString() });
      return;
    }

    if (pendingInviteSetup?.groupId === groupId) {
      clearPendingInviteSetup();
    }
  }, [groupId, planOnly, versionId]);
}
