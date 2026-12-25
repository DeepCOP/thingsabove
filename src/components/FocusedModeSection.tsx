import { useFocusedMode, useFocusedModeNavigation } from '@/src/hooks/useFocusedMode';
import { useMyPlanProgressPlans } from '@/src/hooks/usePlanProgress';
import { useTranslation } from 'react-i18next';
import { Switch, Text, View } from 'react-native';

export default function FocusedModeSection() {
  const { t } = useTranslation('app');
  const focused = useFocusedMode();
  const { userId, settings } = focused;
  const { openFocusedPlan, openFullApp } = useFocusedModeNavigation();
  const plansQuery = useMyPlanProgressPlans(userId);
  const plans = plansQuery.data ?? [];

  if (!userId) return null;

  const savedRun = plans.find((plan) => plan.progress_id === settings.progressId);
  const targetRun = savedRun ?? plans[0];
  const planTitle = focused.enabled ? savedRun?.title : targetRun?.title;

  const handleToggle = (turnOn: boolean) => {
    if (turnOn) {
      if (targetRun) openFocusedPlan(targetRun.progress_id);
      return;
    }
    // Keeps the focused plan open above the Plans tab.
    openFullApp(focused.progressId);
  };

  return (
    <View className="mb-8">
      <Text className="mb-1 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {t('appExperience')}
      </Text>

      <View className="flex-row items-center border-b border-gray-200 py-4 dark:border-neutral-800">
        <View className="flex-1 pr-4">
          <Text className="text-base font-semibold text-gray-900 dark:text-white">
            {t('focusedMode')}
          </Text>
          <Text className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t('focusedModeHint')}
          </Text>
        </View>
        <Switch
          accessibilityLabel={t('focusedMode')}
          accessibilityHint={t('focusedModeHint')}
          value={focused.enabled}
          // Turning on needs a plan the user has started; turning off is always allowed.
          disabled={!focused.enabled && !targetRun}
          trackColor={{ true: '#16a34a' }}
          onValueChange={handleToggle}
        />
      </View>

      <View
        accessible
        accessibilityLabel={`${t('focusedReadingPlan')}, ${planTitle ?? t('focusedPlanNone')}`}
        className="min-h-14 border-b border-gray-200 py-4 dark:border-neutral-800">
        <Text className="text-sm text-gray-500 dark:text-gray-400">{t('focusedReadingPlan')}</Text>
        <Text className="mt-1 text-base text-gray-900 dark:text-white" numberOfLines={2}>
          {planTitle ?? t('focusedPlanNone')}
        </Text>
      </View>
    </View>
  );
}
