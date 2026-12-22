import FocusedModeSection from '@/src/components/FocusedModeSection';
import LanguageSelector from '@/src/components/LanguageSelector';
import { useBible } from '@/src/state/BibleContext';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, TouchableOpacity, useColorScheme, View } from 'react-native';

type Props = {
  progressId: string;
};

export default function FocusedModeSettings({ progressId }: Props) {
  const { t } = useTranslation('app');
  const router = useRouter();
  const { versionLabel } = useBible();
  const iconColor = useColorScheme() === 'dark' ? '#d1d5db' : '#4b5563';

  return (
    <ScrollView
      className="flex-1 bg-white px-4 pt-6 dark:bg-black"
      contentContainerStyle={{ paddingBottom: 48 }}>
      <FocusedModeSection progressId={progressId} />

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
    </ScrollView>
  );
}
