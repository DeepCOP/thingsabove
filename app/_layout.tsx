import {
  Merriweather_300Light,
  Merriweather_400Regular,
  Merriweather_700Bold,
  Merriweather_900Black,
} from '@expo-google-fonts/merriweather';
import {
  OpenSans_400Regular,
  OpenSans_400Regular_Italic,
  OpenSans_600SemiBold,
  OpenSans_600SemiBold_Italic,
  OpenSans_700Bold,
  OpenSans_700Bold_Italic,
  useFonts,
} from '@expo-google-fonts/open-sans';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import UpdateReadyBanner from '@/src/components/UpdateReadyBanner';
import { useFriends, usePendingFriendRequests } from '@/src/hooks/useFriends';
import { useLastSeenTracker } from '@/src/hooks/useLastSeen';
import { useNotifications } from '@/src/hooks/useNotifications';
import { useRealtimeFriends } from '@/src/hooks/useRealtimeFriends';
import { useRealtimeNotifications } from '@/src/hooks/useRealtimeNotifications';
import { useThemePreference } from '@/src/hooks/useThemePreference';
import { useUserLocation } from '@/src/hooks/useUserLocation';
import LanguageProvider from '@/src/i18n/LanguageProvider';
import { mutationQueue } from '@/src/lib/mutationQueue';
import { QueryProviderWrapper } from '@/src/lib/queryClient';
import { supabase } from '@/src/lib/supabaseClient';
import { AuthProvider, useAuth } from '@/src/state/AuthContext';
import { BibleProvider } from '@/src/state/BibleContext';
import { useAppStore } from '@/src/state/useAppStore';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateFriendQueries } from '@/src/lib/queryInvalidation';
import '../global.css';

SplashScreen.preventAutoHideAsync();
WebBrowser.maybeCompleteAuthSession();

export default function RootLayout() {
  const { resolvedTheme } = useThemePreference();

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider value={resolvedTheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AuthProvider>
            <QueryProviderWrapper>
              <BottomSheetModalProvider>
                <LanguageProvider>
                  <BibleProvider>
                    <RootLayoutContent />
                  </BibleProvider>
                </LanguageProvider>
              </BottomSheetModalProvider>
            </QueryProviderWrapper>
          </AuthProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

function RootLayoutContent() {
  const { session, loading } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const [hasHydratedAppStore, setHasHydratedAppStore] = useState(() =>
    useAppStore.persist.hasHydrated(),
  );
  useNotifications(userId);
  useFriends(userId);
  usePendingFriendRequests(userId);

  useUserLocation();
  const handleNotificationsNew = useCallback(() => {
    if (!userId) return;
    void queryClient.invalidateQueries({ queryKey: ['notifications', userId] });
    void queryClient.invalidateQueries({ queryKey: ['notifications_count', userId] });
  }, [queryClient, userId]);

  const handleFriendsNew = useCallback(() => {
    void invalidateFriendQueries(queryClient, userId);
  }, [queryClient, userId]);

  useRealtimeNotifications(session?.user?.id, handleNotificationsNew);
  useRealtimeFriends(session?.user?.id, handleFriendsNew);

  useLastSeenTracker();
  const [loaded] = useFonts({
    OpenSansRegular: OpenSans_400Regular,
    OpenSansSemiBold: OpenSans_600SemiBold,
    OpenSansBold: OpenSans_700Bold,
    MerriWeather300Light: Merriweather_300Light,
    MerriWeather400Regular: Merriweather_400Regular,
    MerriWeather700Bold: Merriweather_700Bold,
    MerriWeather900Black: Merriweather_900Black,
    OpenSansRegularItalic: OpenSans_400Regular_Italic,
    OpenSansSemiBoldItalic: OpenSans_600SemiBold_Italic,
    OpenSansBoldItalic: OpenSans_700Bold_Italic,
  });
  const isAppReady = loaded && !loading && hasHydratedAppStore;

  useEffect(() => {
    const unsubscribeHydrate = useAppStore.persist.onHydrate(() => {
      setHasHydratedAppStore(false);
    });
    const unsubscribeFinishHydration = useAppStore.persist.onFinishHydration(() => {
      setHasHydratedAppStore(true);
    });

    setHasHydratedAppStore(useAppStore.persist.hasHydrated());

    return () => {
      unsubscribeHydrate();
      unsubscribeFinishHydration();
    };
  }, []);

  useEffect(() => {
    mutationQueue.setExecutor(async (item) => {
      const { key, payload } = item;
      if (key === 'start_plan') {
        const { plan_id, user_id } = payload;
        await supabase.from('plan_progress').insert({
          user_id,
          plan_id,
          current_day: 1,
          completed_days: [],
        });
        return;
      }
      if (key === 'toggle_reaction') {
        const { plan_id } = payload;
        await supabase.rpc('toggle_reaction', {
          p_plan_id: plan_id,
          p_reaction_type: 'helpful',
        });
        return;
      }

      throw new Error('Unknown queued mutation key: ' + key);
    });
  }, []);

  useEffect(() => {
    if (isAppReady) {
      SplashScreen.hideAsync();
    }
  }, [isAppReady]);

  if (!isAppReady) return null;

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        initialRouteName="app"
        screenOptions={{
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="app" options={{ headerShown: false }} />
      </Stack>
      <UpdateReadyBanner />
    </>
  );
}
