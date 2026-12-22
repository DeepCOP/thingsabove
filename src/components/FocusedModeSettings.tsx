import FocusedModeSection from '@/src/components/FocusedModeSection';
import LanguageSelector from '@/src/components/LanguageSelector';
import AppVersionRows from '@/src/components/AppVersionRows';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

type Props = {
  progressId: string;
};

export default function FocusedModeSettings({ progressId }: Props) {
  const { t } = useTranslation('app');

  return (
    <ScrollView
      className="flex-1 bg-white px-4 pt-6 dark:bg-black"
      contentContainerStyle={{ paddingBottom: 48 }}>
      <FocusedModeSection progressId={progressId} />

      <LanguageSelector />

      <View className="mt-8">
        <Text className="text-lg font-semibold dark:text-white mb-3">{t('about')}</Text>

        <AppVersionRows />
      </View>
    </ScrollView>
  );
}
