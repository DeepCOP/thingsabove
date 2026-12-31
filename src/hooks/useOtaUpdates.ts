import * as Updates from 'expo-updates';
import { useColorScheme } from 'nativewind';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

const FOREGROUND_CHECK_INTERVAL_MS = 15 * 60 * 1000;

const MIN_BACKGROUND_FOR_RELOAD_MS = 5 * 60 * 1000;

// Match the splash screen backgrounds in app.config.js.
const RELOAD_BACKGROUND = { light: '#ffffff', dark: '#000000' } as const;

export function useOtaUpdates() {
  const { isUpdatePending, isChecking, isDownloading } = Updates.useUpdates();
  const { colorScheme } = useColorScheme();

  const pendingRef = useRef(false);
  pendingRef.current = isUpdatePending;
  const busyRef = useRef(false);
  busyRef.current = isChecking || isDownloading;
  const colorSchemeRef = useRef(colorScheme);
  colorSchemeRef.current = colorScheme;

  // The launch itself counts as a check: ON_LOAD already ran one.
  const lastCheckRef = useRef(Date.now());
  const backgroundedAtRef = useRef<number | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const reload = () => {
      reloadingRef.current = true;
      Updates.reloadAsync({
        reloadScreenOptions: {
          backgroundColor: RELOAD_BACKGROUND[colorSchemeRef.current === 'dark' ? 'dark' : 'light'],
          fade: true,
        },
      }).catch(() => {
        // Reload failed; the update still applies on the next cold start.
        reloadingRef.current = false;
      });
    };

    const checkAndFetch = async () => {
      if (busyRef.current || pendingRef.current) return;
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
      if (state === 'background') {
        if (backgroundedAtRef.current === null) backgroundedAtRef.current = Date.now();
        return;
      }
      if (state !== 'active' || reloadingRef.current) return;

      const backgroundedAt = backgroundedAtRef.current;
      backgroundedAtRef.current = null;
      const awayMs = backgroundedAt === null ? 0 : Date.now() - backgroundedAt;

      if (pendingRef.current && awayMs >= MIN_BACKGROUND_FOR_RELOAD_MS) {
        reload();
        return;
      }
      void checkAndFetch();
    });
    return () => sub.remove();
  }, []);
}
