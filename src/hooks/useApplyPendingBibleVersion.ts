import { formatBibleVersionSize } from '@/src/lib/bibleVersionService';
import { type BibleVersionListItem, useBible } from '@/src/state/BibleContext';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

const PENDING_VERSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function useApplyPendingBibleVersion() {
  const { t } = useTranslation('app');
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

    const finish = () => {
      applyingVersionId.current = null;
      // Only clear the request this run handled; a newer invite may have replaced it.
      if (useAppStore.getState().pendingBibleVersion?.versionId === entry.id) {
        clearPending();
      }
    };

    const apply = async () => {
      try {
        const needsAdding = !entry.isAdded || (!entry.isOnline && !entry.isInstalled);
        if (needsAdding) await addVersion(entry.id);
        await setVersion(entry.id);
        finish();
      } catch (error) {
        console.warn('Unable to apply the Bible version from the invite link:', error);
        if (needsDownload(entry)) {
          promptRetry();
        } else {
          finish();
        }
      }
    };

    const promptRetry = () => {
      Alert.alert(
        t('inviteVersionDownloadFailedTitle', { version: entry.shortLabel }),
        t('inviteVersionDownloadFailedMessage'),
        [
          { text: t('cancel'), style: 'cancel', onPress: finish },
          { text: t('tryAgain'), onPress: () => void apply() },
        ],
        { cancelable: false },
      );
    };

    // Downloading uses data and storage, so the user decides; online versions just switch.
    if (needsDownload(entry)) {
      Alert.alert(
        t('inviteVersionDownloadTitle', { version: entry.shortLabel }),
        entry.sizeBytes > 0
          ? t('inviteVersionDownloadMessage', {
              label: entry.label,
              size: formatBibleVersionSize(entry.sizeBytes),
            })
          : t('inviteVersionDownloadMessageNoSize', { label: entry.label }),
        [
          { text: t('notNow'), style: 'cancel', onPress: finish },
          { text: t('download', { ns: 'bible' }), onPress: () => void apply() },
        ],
        { cancelable: false },
      );
      return;
    }

    void apply();
  }, [addVersion, clearPending, pending, preferencesReady, setVersion, t, userId, versions]);
}

const needsDownload = (entry: BibleVersionListItem) => !entry.isOnline && !entry.isInstalled;
