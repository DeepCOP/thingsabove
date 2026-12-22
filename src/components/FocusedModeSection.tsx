import { useFocusedMode, useFocusedModeNavigation } from '@/src/hooks/useFocusedMode';
import { useMyPlanProgressPlans } from '@/src/hooks/usePlanProgress';
import { useAppStore } from '@/src/state/useAppStore';
import { useTranslation } from 'react-i18next';
import { Switch, Text, View } from 'react-native';

type Props = {
  progressId: string | null;
};

export default function FocusedModeSection({ progressId }: Props) {
  const { t } = useTranslation('app');
  const focused = useFocusedMode();
  const { userId, settings } = focused;
  const { openFocusedPlan, openFullApp } = useFocusedModeNavigation();
  const updateFocusedMode = useAppStore((state) => state.updateFocusedMode);
  const plansQuery = useMyPlanProgressPlans(userId);
  const plans = plansQuery.data ?? [];

  if (!userId) return null;

  const currentRun = progressId ? plans.find((plan) => plan.progress_id === progressId) : undefined;
  const focusedPlanTitle = focused.enabled
    ? plans.find((plan) => plan.plan_id === settings.planId)?.title
    : undefined;

  const handleToggle = (turnOn: boolean) => {
    if (turnOn) {
      if (currentRun) openFocusedPlan(currentRun.plan_id, currentRun.progress_id);
      return;
    }
    // Leaving focused mode from its own screens resets navigation, keeping this plan open.
    if (focused.homeProgressId) {
      openFullApp(progressId ?? focused.homeProgressId);
    } else {
      updateFocusedMode(userId, { enabled: false });
    }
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
          // Turning on needs the plan Settings was opened from; turning off is always allowed.
          disabled={!focused.enabled && !currentRun}
          trackColor={{ true: '#16a34a' }}
          onValueChange={handleToggle}
        />
      </View>

      <View
        accessible
        accessibilityLabel={`${t('focusedReadingPlan')}, ${focusedPlanTitle ?? t('focusedPlanNone')}`}
        className="min-h-14 border-b border-gray-200 py-4 dark:border-neutral-800">
        <Text className="text-sm text-gray-500 dark:text-gray-400">{t('focusedReadingPlan')}</Text>
        <Text className="mt-1 text-base text-gray-900 dark:text-white" numberOfLines={2}>
          {focusedPlanTitle ?? t('focusedPlanNone')}
        </Text>
      </View>
    </View>
  );
}
