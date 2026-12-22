import { useTranslation } from 'react-i18next';
import { deleteAccount } from '@/src/api/mutations';
import LoadingSpinner from '@/src/components/LoadingSpinner';
import LanguageSelector from '@/src/components/LanguageSelector';
import FocusedModeSettings from '@/src/components/FocusedModeSettings';
import { useNotificationSettings } from '@/src/hooks/useNotificationSetting';
import { useFocusedMode } from '@/src/hooks/useFocusedMode';
import { registerForPushNotificationsAsync } from '@/src/hooks/usePushNotifications';
import { openStoreReviewPage } from '@/src/lib/storeReview';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';

/**
 * Opened from a plan's menu (with that plan's `progressId`) or while focused
 * mode is on, Settings shows the reduced screen with the focused mode options.
 * Anywhere else it shows the full Settings.
 */
export default function SettingsScreen() {
  const { homeProgressId } = useFocusedMode();
  const params = useLocalSearchParams<{ progressId?: string | string[] }>();
  const fromPlan = Array.isArray(params.progressId) ? params.progressId[0] : params.progressId;
  const planProgressId = fromPlan || homeProgressId;

  return planProgressId ? (
    <FocusedModeSettings progressId={planProgressId} />
  ) : (
    <NotificationSettingsScreen />
  );
}

function NotificationSettingsScreen() {
  const { t } = useTranslation('app');
  const {
    aiNotificationsEnabled,
    groupDayCompletedPushNotificationsEnabled,
    toggleAiNotifications,
    toggleGroupDayCompletedPushNotifications,
    loading,
  } = useNotificationSettings();

  const { session } = useAuth();
  const { theme, setTheme } = useAppStore();
  const [deletingAccount, setDeletingAccount] = useState(false);
  const appVersion =
    Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? t('unknown');
  const buildNumber =
    Application.nativeBuildVersion ??
    String(
      Constants.expoConfig?.ios?.buildNumber ??
        Constants.expoConfig?.android?.versionCode ??
        t('unknown'),
    );
  // Commit of the running JS bundle (from the OTA update when one is applied).
  const gitCommit = Constants.expoConfig?.extra?.gitCommit;
  const revision = typeof gitCommit === 'string' ? gitCommit.slice(0, 7) : t('unknown');

  const handleToggleDailyEncouragement = async (nextValue: boolean) => {
    // Only when enabling
    if (nextValue) {
      const token = await registerForPushNotificationsAsync();
      if (!token) return;
    }
    toggleAiNotifications(nextValue);
  };

  const handleToggleGroupDayCompleted = async (nextValue: boolean) => {
    if (nextValue) {
      const token = await registerForPushNotificationsAsync();
      if (!token) return;
    }
    toggleGroupDayCompletedPushNotifications(nextValue);
  };

  const handleDeleteAccount = async () => {
    const userId = session?.user?.id;

    if (!userId) {
      Alert.alert(t('error'), t('signInToDelete'));
      return;
    }

    setDeletingAccount(true);

    try {
      await deleteAccount(userId);
    } catch {
      Alert.alert(t('error'), t('deleteAccountError'));
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleRateApp = async () => {
    try {
      await openStoreReviewPage();
    } catch {
      Alert.alert(t('error'), t('rateAppError'));
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(t('deleteAccount'), t('deleteAccountConfirmation'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: handleDeleteAccount },
    ]);
  };

  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black px-4 pt-6"
      contentContainerStyle={{ paddingBottom: 48 }}>
      <LanguageSelector />
      <Text className="text-xl font-bold dark:text-white mb-6">{t('notifications')}</Text>
      {loading ? <LoadingSpinner /> : null}

      {/* OCCASIONAL AI NOTIFICATIONS */}
      <View className="flex-row items-center justify-between py-4 border-b border-gray-200 dark:border-neutral-800">
        <View className="flex-1 pr-4">
          <Text className="font-semibold dark:text-white">{t('encouragementNotifications')}</Text>
          <Text className="text-xs text-gray-500 mt-1">{t('encouragementDescription')}</Text>
        </View>

        <Switch
          disabled={loading}
          value={aiNotificationsEnabled}
          onValueChange={handleToggleDailyEncouragement}
        />
      </View>

      <View className="flex-row items-center justify-between py-4 border-b border-gray-200 dark:border-neutral-800">
        <View className="flex-1 pr-4">
          <Text className="font-semibold dark:text-white">{t('groupProgressNotifications')}</Text>
          <Text className="text-xs text-gray-500 mt-1">{t('groupProgressDescription')}</Text>
        </View>

        <Switch
          disabled={loading}
          value={groupDayCompletedPushNotificationsEnabled}
          onValueChange={handleToggleGroupDayCompleted}
        />
      </View>

      {/* THEME */}
      <View className="mt-8">
        <Text className="text-lg font-semibold dark:text-white mb-3">{t('appearance')}</Text>

        {(['system', 'light', 'dark'] as const).map((option) => (
          <TouchableOpacity
            key={option}
            onPress={() => setTheme(option)}
            className="flex-row items-center justify-between py-3 border-b border-gray-200 dark:border-neutral-800">
            <Text className="capitalize dark:text-white">{t(`theme_${option}`)}</Text>

            {theme === option && (
              <Text className="text-xs text-blue-500 font-semibold">{t('active')}</Text>
            )}
          </TouchableOpacity>
        ))}
      </View>

      <View className="mt-8">
        <Text className="text-lg font-semibold dark:text-white mb-3">{t('about')}</Text>

        <View className="flex-row items-center justify-between py-3 ">
          <Text className="text-gray-500 dark:text-gray-400">{t('version')}</Text>
          <Text className="dark:text-white">{`${appVersion} (${buildNumber})`}</Text>
        </View>

        <View className="flex-row items-center justify-between py-3 ">
          <Text className="text-gray-500 dark:text-gray-400">{t('revision')}</Text>
          <Text selectable className="dark:text-white">
            {revision}
          </Text>
        </View>

        {Platform.OS !== 'web' ? (
          <TouchableOpacity
            onPress={handleRateApp}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('rateApp')}
            accessibilityHint={t('rateAppDescription')}
            className="mt-3 flex-row items-center rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 dark:border-amber-900/60 dark:bg-amber-950/30">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/50">
              <Ionicons name="star" size={20} color="#f59e0b" />
            </View>
            <View className="flex-1 px-3">
              <Text className="font-semibold text-gray-900 dark:text-white">{t('rateApp')}</Text>
              <Text className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                {t('rateAppDescription')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
          </TouchableOpacity>
        ) : null}
      </View>

      <View className="mt-8">
        <Text className="text-lg font-semibold dark:text-white mb-3">{t('account')}</Text>

        <TouchableOpacity
          onPress={confirmDeleteAccount}
          disabled={deletingAccount}
          className="flex-row items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-4 dark:border-red-900 dark:bg-red-950/30">
          <View className="flex-1 pr-4">
            <Text className="font-semibold text-red-600">
              {deletingAccount ? t('deletingAccount') : t('deleteAccount')}
            </Text>
            <Text className="mt-1 text-xs text-red-700 dark:text-red-300">
              {t('deleteAccountDescription')}
            </Text>
          </View>
          <Text className="text-xs font-semibold text-red-600">{t('delete')}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
