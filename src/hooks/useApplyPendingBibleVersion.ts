import { useBible } from '@/src/state/BibleContext';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';
import { useEffect, useRef } from 'react';

const PENDING_VERSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function useApplyPendingBibleVersion() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const pending = useAppStore((state) => state.pendingBibleVersion);
  const clearPending = useAppStore((state) => state.clearPendingBibleVersion);
  const { versions, addVersion, setVersion, preferencesReady } = useBible();
  const applyingVersionId = useRef<string | null>(null);

  useEffect(() => {
    if (!pending || !userId || pending.userId !== userId || !preferencesReady) return;
    if (applyingVersionId.current === pending.versionId) return;

    const entry = versions.find((version) => version.id === pending.versionId);

    if (!entry) {
      if (Date.now() - new Date(pending.savedAt).getTime() > PENDING_VERSION_TTL_MS) {
        clearPending();
      }
      return;
    }

    if (entry.isActive) {
      clearPending();
      return;
    }

    applyingVersionId.current = entry.id;

    const apply = async () => {
      try {
        const needsAdding = !entry.isAdded || (!entry.isOnline && !entry.isInstalled);
        if (needsAdding) await addVersion(entry.id);
        await setVersion(entry.id);
      } catch (error) {
        console.warn('Unable to apply the Bible version from the invite link:', error);
      } finally {
        applyingVersionId.current = null;
        // Only clear the request this run handled; a newer invite may have replaced it.
        if (useAppStore.getState().pendingBibleVersion?.versionId === entry.id) {
          clearPending();
        }
      }
    };

    void apply();
  }, [addVersion, clearPending, pending, preferencesReady, setVersion, userId, versions]);
}
