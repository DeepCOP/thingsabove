import { useFocusedModeNavigation } from '@/src/hooks/useFocusedMode';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Shown when Focused Mode is on but its plan is gone, e.g. it was stopped on another device. */
export default function FocusedNoPlan() {
  const { t } = useTranslation('plans');
  const { openFullApp } = useFocusedModeNavigation();

  return (
    <SafeAreaView className="flex-1 bg-white dark:bg-black">
      <View className="flex-1 items-center justify-center px-8">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-gray-100 dark:bg-neutral-900">
          <Ionicons name="book-outline" size={30} color="#9ca3af" />
        </View>
        <Text className="mt-5 text-center text-xl font-bold text-gray-900 dark:text-white">
          {t('focusedNoPlanTitle')}
        </Text>
        <Text className="mt-2 text-center text-base text-gray-600 dark:text-gray-400">
          {t('focusedNoPlanMessage')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          className="mt-6 rounded-full bg-black px-6 py-3 dark:bg-white"
          onPress={() => openFullApp()}>
          <Text className="font-semibold text-white dark:text-black">{t('switchToFullApp')}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
