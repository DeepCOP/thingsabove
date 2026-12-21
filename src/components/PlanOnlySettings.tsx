import LanguageSelector from '@/src/components/LanguageSelector';
import { useBible } from '@/src/state/BibleContext';
import { useAppStore } from '@/src/state/useAppStore';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Switch, Text, TouchableOpacity, useColorScheme, View } from 'react-native';

/**
 * Settings while plan-only view is on: only the language, the Bible version,
 * and the switch back to the full app.
 */
export default function PlanOnlySettings() {
  const { t } = useTranslation('app');
  const router = useRouter();
  const { versionLabel } = useBible();
  const exitPlanOnly = useAppStore((state) => state.exitPlanOnly);
  const iconColor = useColorScheme() === 'dark' ? '#d1d5db' : '#4b5563';

  const switchToFullApp = () => {
    exitPlanOnly();
    // Clear the plan-only stack (plan, settings) so the full app starts fresh at its tabs.
    if (router.canDismiss()) router.dismissAll();
    router.replace('/app/(tabs)/PlansTab');
  };

  return (
    <ScrollView
      className="flex-1 bg-white px-4 pt-6 dark:bg-black"
      contentContainerStyle={{ paddingBottom: 48 }}>
      <LanguageSelector />

      <View className="mb-8">
        <Text className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">
          {t('bibleVersion')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t('bibleVersion')}
          accessibilityValue={{ text: versionLabel }}
          onPress={() => router.push('/app/bible/versions')}
          className="min-h-14 flex-row items-center rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-neutral-700 dark:bg-neutral-900">
          <Ionicons name="book-outline" size={22} color={iconColor} accessible={false} />
          <Text className="mx-3 flex-1 text-base text-gray-900 dark:text-white">
            {versionLabel}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={iconColor} accessible={false} />
        </TouchableOpacity>
      </View>

      <Text className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">
        {t('appView')}
      </Text>
      <View className="flex-row items-center rounded-xl border border-gray-200 px-4 py-4 dark:border-neutral-700">
        <View className="flex-1 pr-4">
          <Text className="font-semibold text-gray-900 dark:text-white">{t('planOnlyView')}</Text>
          <Text className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t('planOnlyViewHint')}
          </Text>
        </View>
        <Switch
          accessibilityLabel={t('planOnlyView')}
          value
          onValueChange={(enabled) => {
            if (!enabled) switchToFullApp();
          }}
        />
      </View>
    </ScrollView>
  );
}
