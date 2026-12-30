import { useOtaUpdates } from '@/src/hooks/useOtaUpdates';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Sits just above the tab bar (56 + bottom inset, see app/app/(tabs)/_layout.tsx).
const TAB_BAR_HEIGHT = 56;

export default function UpdateReadyBanner() {
  const { t } = useTranslation('app');
  const insets = useSafeAreaInsets();
  const { isUpdateReady, restart, dismiss } = useOtaUpdates();

  if (!isUpdateReady) return null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 px-4"
      style={{ bottom: insets.bottom + TAB_BAR_HEIGHT + 12 }}>
      <View
        accessibilityRole="alert"
        className="flex-row items-center rounded-2xl bg-gray-900 py-3 pl-4 pr-2 shadow-lg dark:bg-gray-800">
        <Ionicons name="sparkles-outline" size={20} color="#ffffff" />
        <View className="ml-3 flex-1">
          <Text className="font-semibold text-white">{t('updateReadyTitle')}</Text>
          <Text className="text-sm text-gray-300">{t('updateReadyMessage')}</Text>
        </View>
        <Pressable
          onPress={restart}
          accessibilityRole="button"
          className="ml-2 rounded-full bg-white px-4 py-2 active:opacity-80">
          <Text className="font-semibold text-gray-900">{t('updateRestart')}</Text>
        </Pressable>
        <Pressable
          onPress={dismiss}
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          hitSlop={8}
          className="ml-1 p-2 active:opacity-60">
          <Ionicons name="close" size={18} color="#d1d5db" />
        </Pressable>
      </View>
    </View>
  );
}
