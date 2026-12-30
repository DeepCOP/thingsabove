import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

// expo-updates checks by itself on cold start (checkAutomatically: 'ON_LOAD');
// this also checks when the app returns to the foreground, at most this often.
const FOREGROUND_CHECK_INTERVAL_MS = 15 * 60 * 1000;

export function useOtaUpdates() {
  const { isUpdatePending, isChecking, isDownloading } = Updates.useUpdates();
  const [dismissed, setDismissed] = useState(false);

  const busyRef = useRef(false);
  busyRef.current = isChecking || isDownloading || isUpdatePending;
  const lastCheckRef = useRef(Date.now());

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const checkAndFetch = async () => {
      if (busyRef.current) return;
      const now = Date.now();
      if (now - lastCheckRef.current < FOREGROUND_CHECK_INTERVAL_MS) return;
      lastCheckRef.current = now;

      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Offline or the server is unreachable: try again on a later return.
      }
    };

    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setDismissed(false);
      void checkAndFetch();
    });
    return () => sub.remove();
  }, []);

  const restart = useCallback(() => {
    Updates.reloadAsync().catch(() => {
      // Reload failed; the update still applies on the next cold start.
    });
  }, []);

  const dismiss = useCallback(() => setDismissed(true), []);

  return {
    isUpdateReady: isUpdatePending && !dismissed,
    restart,
    dismiss,
  };
}
