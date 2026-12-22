import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

export default function AppVersionRows() {
  const { t } = useTranslation('app');
  const appVersion =
    Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? t('unknown');
  const buildNumber =
    Application.nativeBuildVersion ??
    String(
      Constants.expoConfig?.ios?.buildNumber ??
        Constants.expoConfig?.android?.versionCode ??
        t('unknown'),
    );
  const gitCommit = Constants.expoConfig?.extra?.gitCommit;
  const revision = typeof gitCommit === 'string' ? gitCommit.slice(0, 7) : t('unknown');

  return (
    <>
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
    </>
  );
}
