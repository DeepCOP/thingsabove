import type { InviteLinkSetup } from '@/src/lib/focusedMode';
import { useAppStore } from '@/src/state/useAppStore';
import { useEffect } from 'react';

export function useRememberInviteLinkSetup(
  groupId: string | undefined,
  setup: InviteLinkSetup | null,
) {
  const focusedMode = setup?.focusedMode ?? false;
  const versionId = setup?.versionId ?? null;

  useEffect(() => {
    if (!groupId) return;
    const { pendingInviteSetup, setPendingInviteSetup, clearPendingInviteSetup } =
      useAppStore.getState();

    if (focusedMode || versionId) {
      setPendingInviteSetup({ groupId, focusedMode, versionId, savedAt: new Date().toISOString() });
      return;
    }

    if (pendingInviteSetup?.groupId === groupId) {
      clearPendingInviteSetup();
    }
  }, [groupId, focusedMode, versionId]);
}
