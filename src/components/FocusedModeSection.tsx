import { useFocusedMode, useFocusedModeNavigation } from '@/src/hooks/useFocusedMode';
import { useMyPlanProgressPlans } from '@/src/hooks/usePlanProgress';
import { pickFocusedProgress } from '@/src/lib/focusedMode';
import { useAppStore } from '@/src/state/useAppStore';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Switch,
  Text,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function FocusedModeSection() {
  const { t } = useTranslation('app');
  const dark = useColorScheme() === 'dark';
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const focused = useFocusedMode();
  const { userId, settings } = focused;
  const { openFocusedPlan, openFullApp } = useFocusedModeNavigation();
  const updateFocusedMode = useAppStore((state) => state.updateFocusedMode);
  const plansQuery = useMyPlanProgressPlans(userId);
  const [pickerOpen, setPickerOpen] = useState(false);
  // Turning focused mode on with no plan chosen opens the picker; picking then turns it on.
  const [enableAfterPick, setEnableAfterPick] = useState(false);
  const iconColor = dark ? '#d1d5db' : '#4b5563';

  // One entry per plan (the list is newest first), for a plan run more than once.
  const plans = useMemo(() => {
    const seen = new Set<string>();
    return (plansQuery.data ?? []).filter((plan) => {
      if (seen.has(plan.plan_id)) return false;
      seen.add(plan.plan_id);
      return true;
    });
  }, [plansQuery.data]);
  const focusedPlanTitle = plans.find((plan) => plan.plan_id === settings.planId)?.title;

  if (!userId) return null;

  const closePicker = () => {
    setPickerOpen(false);
    setEnableAfterPick(false);
  };

  const handleToggle = (enabled: boolean) => {
    if (!enabled) {
      // Leaving focused mode from its own screens resets navigation to the full app.
      if (focused.homeProgressId) {
        openFullApp();
      } else {
        updateFocusedMode(userId, { enabled: false });
      }
      return;
    }

    const run = settings.planId
      ? pickFocusedProgress(plansQuery.data ?? [], settings.planId, settings.progressId)
      : null;
    if (run && settings.planId) {
      openFocusedPlan(settings.planId, run.progress_id);
      return;
    }
    setEnableAfterPick(true);
    setPickerOpen(true);
  };

  const handlePick = (planId: string) => {
    const run = pickFocusedProgress(plansQuery.data ?? [], planId);
    const turnOn = settings.enabled || enableAfterPick;
    closePicker();
    if (!run) return;

    if (turnOn) {
      openFocusedPlan(planId, run.progress_id);
    } else {
      updateFocusedMode(userId, { planId, progressId: run.progress_id });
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
          value={settings.enabled && !!settings.planId}
          trackColor={{ true: '#16a34a' }}
          onValueChange={handleToggle}
        />
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('focusedReadingPlan')}
        accessibilityValue={{ text: focusedPlanTitle ?? t('chooseFocusedPlan') }}
        onPress={() => setPickerOpen(true)}
        className="min-h-14 flex-row items-center border-b border-gray-200 py-4 dark:border-neutral-800">
        <View className="flex-1 pr-4">
          <Text className="text-sm text-gray-500 dark:text-gray-400">
            {t('focusedReadingPlan')}
          </Text>
          <Text className="mt-1 text-base text-gray-900 dark:text-white" numberOfLines={2}>
            {focusedPlanTitle ?? t('chooseFocusedPlan')}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={iconColor} accessible={false} />
      </TouchableOpacity>

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={closePicker}>
        <View
          className="flex-1 items-center justify-center px-6"
          style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            className="absolute inset-0 bg-black/40"
            onPress={closePicker}
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={closePicker}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-neutral-700 dark:bg-neutral-900"
            style={{ maxHeight: Math.min(560, height - insets.top - insets.bottom - 48) }}>
            <View className="flex-row items-center border-b border-gray-100 px-4 py-2 dark:border-neutral-800">
              <Text
                accessibilityRole="header"
                className="mr-3 flex-1 text-lg font-semibold text-gray-900 dark:text-white">
                {t('focusedReadingPlan')}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('close')}
                onPress={closePicker}
                className="h-11 w-11 items-center justify-center rounded-full">
                <Ionicons name="close" size={24} color={iconColor} accessible={false} />
              </TouchableOpacity>
            </View>
            {plansQuery.isLoading ? (
              <ActivityIndicator className="my-8" />
            ) : plans.length === 0 ? (
              <Text className="px-6 py-8 text-center text-base text-gray-500 dark:text-gray-400">
                {t('noPlansToFocus')}
              </Text>
            ) : (
              <FlatList
                data={plans}
                keyExtractor={(plan) => plan.plan_id}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ padding: 8 }}
                accessibilityRole="radiogroup"
                renderItem={({ item }) => {
                  const selected = item.plan_id === settings.planId;
                  return (
                    <TouchableOpacity
                      accessibilityRole="radio"
                      accessibilityLabel={item.title}
                      accessibilityState={{ checked: selected }}
                      onPress={() => handlePick(item.plan_id)}
                      className={`min-h-12 flex-row items-center rounded-xl px-3 py-3 ${
                        selected ? 'bg-blue-50 dark:bg-blue-950' : ''
                      }`}>
                      <View className="mr-3 flex-1">
                        <Text
                          className={`text-base ${
                            selected
                              ? 'font-semibold text-blue-700 dark:text-blue-300'
                              : 'text-gray-900 dark:text-white'
                          }`}>
                          {item.title}
                        </Text>
                        {item.completed_once ? (
                          <Text className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                            {t('planCompleted')}
                          </Text>
                        ) : null}
                      </View>
                      {selected ? (
                        <Ionicons
                          name="checkmark"
                          size={22}
                          color={dark ? '#93c5fd' : '#1d4ed8'}
                          accessible={false}
                        />
                      ) : null}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
