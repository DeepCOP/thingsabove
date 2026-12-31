import { useTranslation } from 'react-i18next';
/* eslint-disable react-hooks/exhaustive-deps */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDayItemsProgress } from '@/src/hooks/useDayItemsProgress';
import { useFetchDevotionalPlanById } from '@/src/hooks/useDevotionalPlans';
import {
  useDevotionalDays,
  useGroupPlanProgressList,
  usePlanProgress,
  useStopPlanProgress,
} from '@/src/hooks/usePlanProgress';
import dayjs from '@/src/lib/dayjs';
import { planDetailKey } from '@/src/lib/queryKeys';
import { useAuth } from '@/src/state/AuthContext';
import { useAppStore } from '@/src/state/useAppStore';
import {
  incrementPlanCompletions,
  incrementPlanCompletionsInInfiniteData,
  sortDayItems,
} from '@/src/utils';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import LoadingSpinner from '@/src/components/LoadingSpinner';
import { usePlanGroup, usePlanGroupMembers } from '@/src/hooks/usePlanGroup';
import { useFocusedMode, useFocusedModeNavigation } from '@/src/hooks/useFocusedMode';
import PlanProgressScreen from '@/src/screens/PlanProgressScreen';
import { DayItemsProgress, DayItemType } from '@/src/types/types';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';

export default function PlanProgress() {
  const { t } = useTranslation('plans');
  const colorScheme = useColorScheme();

  const insets = useSafeAreaInsets();
  const { progressId, dayId, dayNumber } = useLocalSearchParams();
  const progressIdParam = Array.isArray(progressId) ? progressId[0] : progressId;
  const router = useRouter();
  const qc = useQueryClient();
  const { clearReflectAndShareRequest, reflectAndShareRequest, setMissedDays } = useAppStore();
  const { session, loading: sessionLoading } = useAuth();
  const focused = useFocusedMode();
  const { openFullApp } = useFocusedModeNavigation();
  // In focused mode this plan is the app's only screen: nothing sits behind it.
  const isFocusedHome = !!focused.progressId && focused.progressId === progressIdParam;
  const { planProgressQuery } = usePlanProgress(
    progressIdParam as string,
    session?.user?.id as string,
  );
  const daysQuery = useDevotionalDays(
    planProgressQuery.data?.plan_id as string,
    session?.user?.id as string,
  );
  const planGroupMembersQuery = usePlanGroupMembers(planProgressQuery.data?.group_id as string);
  const planGroupQuery = usePlanGroup(planProgressQuery.data?.group_id ?? '');
  const planProgress = planProgressQuery.data;
  const isGroupOwner = !!session?.user?.id && planGroupQuery.data?.created_by === session.user.id;
  const isPlanGone = planProgressQuery.data === null;
  const days = daysQuery.data;
  const groupMemberIds = useMemo(
    () => planGroupMembersQuery.data?.map((member) => member.user_id).filter(Boolean) ?? [],
    [planGroupMembersQuery.data],
  );
  const groupPlanProgressesQuery = useGroupPlanProgressList(
    groupMemberIds,
    planProgress?.group_id as string,
  );
  const planQuery = useFetchDevotionalPlanById(planProgress?.plan_id as string);
  const plan = planQuery.data;
  const [selectedDayNumber, setSelectedDay] = useState<number>(1);
  const [refreshing, setRefreshing] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const stopPlanProgressMutation = useStopPlanProgress();
  const today = dayjs().startOf('day');
  const normalizedStartDate = planProgress?.start_date
    ? planProgress.group_id
      ? planProgress.start_date.slice(0, 10)
      : planProgress.start_date
    : null;
  const planStartDate = normalizedStartDate ? dayjs(normalizedStartDate).startOf('day') : null;

  const currentDayData = planStartDate
    ? days?.find((d) => planStartDate.add(d.day_number - 1, 'day').isSame(today, 'day'))
    : undefined;
  const targetDayNumber = useMemo(() => {
    const rawDayNumber = Array.isArray(dayNumber) ? dayNumber[0] : dayNumber;
    const parsedDayNumber = Number(rawDayNumber);

    if (Number.isFinite(parsedDayNumber) && parsedDayNumber > 0) {
      return parsedDayNumber;
    }

    const rawDayId = Array.isArray(dayId) ? dayId[0] : dayId;
    if (!rawDayId || !days) {
      return null;
    }

    return days.find((day) => day.id === rawDayId)?.day_number ?? null;
  }, [dayId, dayNumber, days]);

  const selectedDay = days?.find((d) => d.day_number === selectedDayNumber);

  const { dayItemsProgressQuery, toggleMutation } = useDayItemsProgress({
    user_id: session?.user?.id!,
    plan_id: planProgress?.plan_id as string,
    progress_id: progressIdParam as string,
    day_id: selectedDay?.id || '',
    group_id: planProgress?.group_id as string,
  });

  const dayItemsProgress = useMemo(() => {
    if (!dayItemsProgressQuery?.data) return null;
    const data = dayItemsProgressQuery?.data;

    return {
      items: [...data].sort(sortDayItems),
    };
  }, [dayItemsProgressQuery?.data]);

  const prevCompletedOnce = useRef<boolean | null>(null);
  const prevPlanComplete = useRef<boolean | null>(null);
  const devotional = dayItemsProgress?.items.find((item) => item.item_type === 'devotional');
  const planTitle = plan?.title ?? t('planProgress');
  const planTotalDays = plan?.total_days ?? days?.length ?? 0;
  const groupPlanProgresses = useMemo(() => {
    const progresses = groupPlanProgressesQuery.data ?? [];

    if (!planProgress?.group_id || !planProgress.user_id) {
      return progresses;
    }

    const hasCurrentProgress = progresses.some((progress) => progress.id === planProgress.id);

    if (hasCurrentProgress) {
      return progresses.map((progress) =>
        progress.id === planProgress.id ? planProgress : progress,
      );
    }

    if (groupMemberIds.includes(planProgress.user_id)) {
      return [planProgress, ...progresses];
    }

    return progresses;
  }, [groupMemberIds, groupPlanProgressesQuery.data, planProgress]);

  useEffect(() => {
    if (!planProgress || !plan) return;
    const completedOnce = !!planProgress.completed_once;
    const completedDaysCount = planProgress.completed_days?.length ?? 0;
    const isPlanComplete = planTotalDays > 0 && completedDaysCount >= planTotalDays;
    const planId = plan.id;
    if (!planId) return;

    const hasPrevCompletedOnce = prevCompletedOnce.current !== null;
    const hasPrevPlanComplete = prevPlanComplete.current !== null;
    const justMarkedCompletedOnce =
      hasPrevCompletedOnce && prevCompletedOnce.current === false && completedOnce === true;
    const justCompleted =
      hasPrevPlanComplete && prevPlanComplete.current === false && isPlanComplete === true;

    if (justMarkedCompletedOnce) {
      const planId = plan.id;
      if (!planId) return;

      const planKey = planDetailKey(planId, session?.user.id);
      qc.setQueryData(planKey, (old: unknown) => incrementPlanCompletions(old, planId));
      qc.setQueriesData({ queryKey: ['discover_plans'] }, (old: unknown) =>
        incrementPlanCompletionsInInfiniteData(old, planId),
      );
      void qc.invalidateQueries({ queryKey: ['search_plans'] });
      void qc.invalidateQueries({ queryKey: planKey });
    }

    if (justCompleted) {
      router.replace({
        pathname: `/app/plan_progress/[progressId]/plan-complete`,
        params: { progressId: planProgress.id, planId },
      });
    }

    prevCompletedOnce.current = completedOnce;
    prevPlanComplete.current = isPlanComplete;
  }, [
    planProgress?.completed_days?.length,
    planProgress?.completed_once,
    planProgress?.id,
    plan?.id,
    planTotalDays,
  ]);

  useEffect(() => {
    if (targetDayNumber && days?.some((day) => day.day_number === targetDayNumber)) {
      setSelectedDay(targetDayNumber);
      return;
    }

    setSelectedDay(currentDayData?.day_number || 1);
  }, [currentDayData, days, targetDayNumber]);

  const missedDays = useMemo(() => {
    if (!planProgress || !plan || !planStartDate) return null;
    return days?.filter((d) => {
      if (currentDayData) {
        return (
          !planProgress?.completed_days?.includes(d.day_number) &&
          d.day_number < currentDayData?.day_number
        );
      }

      return (
        !planProgress?.completed_days?.includes(d.day_number) &&
        planStartDate.add(d.day_number - 1, 'day').diff(today, 'day') < 0
      );
    });
  }, [planProgress, currentDayData, plan, planStartDate, today.valueOf(), days]);

  useEffect(() => {
    if (!isPlanGone) return;
    void qc.invalidateQueries({ queryKey: ['my_plan_progress_plans', session?.user?.id] });
  }, [isPlanGone, qc, session?.user?.id]);

  function handleItemPress(item: DayItemsProgress) {
    router.push({
      pathname: `/app/devotional_detail/[planId]/[dayId]/[itemId]`,
      params: {
        progressId: progressIdParam,
        planId: plan?.id || '',
        dayId: selectedDay?.id || '',
        itemId: item.id || '',
        groupId: planProgress?.group_id as string,
      },
    });
  }

  function handleStopPlanPress() {
    const userId = session?.user?.id;
    const targetProgressId = planProgress?.id;

    if (!userId || !targetProgressId) return;

    Alert.alert(t('stopPlanTitle'), t('stopPlanMessage'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('stopPlan'),
        style: 'destructive',
        onPress: () => {
          stopPlanProgressMutation.mutate(
            { user_id: userId, progress_id: targetProgressId },
            {
              onSuccess: () => {
                router.replace('/app/(tabs)/PlansTab');
              },
              onError: (error) => {
                console.error('Error stopping plan:', error);
                Alert.alert(t('stopPlanError'), t('pleaseTryAgain'));
              },
            },
          );
        },
      },
    ]);
  }

  function handleInvitePress() {
    if (!plan?.id) return;

    setMenuVisible(false);
    router.push({
      pathname: '/app/devotional_detail/[planId]/invite-friends',
      params: {
        planId: plan.id,
        startDate: normalizedStartDate ?? '',
        groupId: planProgress?.group_id ?? '',
        progressId: planProgress?.id ?? '',
      },
    });
  }

  const handleRefresh = async () => {
    setRefreshing(true);
    const refreshStartedAt = Date.now();

    try {
      const refreshTasks: Promise<unknown>[] = [
        planProgressQuery.refetch(),
        daysQuery.refetch(),
        planQuery.refetch(),
        dayItemsProgressQuery.refetch(),
      ];

      if (planProgress?.group_id) {
        refreshTasks.push(planGroupMembersQuery.refetch());

        if (groupMemberIds.length) {
          refreshTasks.push(groupPlanProgressesQuery.refetch());
        }
      }

      await Promise.allSettled(refreshTasks);
    } finally {
      const elapsed = Date.now() - refreshStartedAt;
      const minimumVisibleDuration = 500;

      if (elapsed < minimumVisibleDuration) {
        await new Promise((resolve) => setTimeout(resolve, minimumVisibleDuration - elapsed));
      }

      setRefreshing(false);
    }
  };

  if (planProgressQuery.isLoading || daysQuery.isLoading || planQuery.isLoading || sessionLoading) {
    return <LoadingSpinner />;
  }

  if (isPlanGone) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-8 dark:bg-black">
        <Stack.Screen options={{ title: t('planProgress') }} />
        <Text className="text-center text-xl font-bold text-gray-900 dark:text-white">
          {t('planGoneTitle')}
        </Text>
        <Text className="mt-2 text-center text-base text-gray-600 dark:text-gray-400">
          {t('planGoneMessage')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          className="mt-6 rounded-full bg-black px-6 py-3 dark:bg-white"
          onPress={() =>
            focused.enabled
              ? openFullApp()
              : router.replace({
                  pathname: '/app/(tabs)/PlansTab',
                  params: { section: 'my-plans' },
                })
          }>
          <Text className="font-semibold text-white dark:text-black">
            {focused.enabled ? t('switchToFullApp') : t('goToMyPlans')}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!planProgress || !days || !plan) {
    return (
      <View className="flex-1 justify-center items-center px-6">
        <Text className="dark:text-white">{t('planNotFound')}</Text>
        {focused.enabled ? (
          <TouchableOpacity
            accessibilityRole="button"
            className="mt-5 rounded-full bg-black px-5 py-3 dark:bg-white"
            onPress={() => openFullApp()}>
            <Text className="font-semibold text-white dark:text-black">{t('switchToFullApp')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: planTitle,
          headerTransparent: false,
          headerStyle: {
            backgroundColor: colorScheme === 'dark' ? '#000' : '#fff',
          },
          ...(isFocusedHome ? { headerBackVisible: false, gestureEnabled: false } : {}),
          headerRight: () => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('openPlanOptions')}
              className="h-10 w-10 items-center justify-center"
              disabled={stopPlanProgressMutation.isPending}
              onPress={() => setMenuVisible(true)}>
              {stopPlanProgressMutation.isPending ? (
                <ActivityIndicator size="small" color={colorScheme === 'dark' ? '#fff' : '#111'} />
              ) : (
                <Ionicons
                  name="ellipsis-vertical"
                  size={22}
                  color={colorScheme === 'dark' ? '#fff' : '#111'}
                />
              )}
            </TouchableOpacity>
          ),
        }}
      />

      <PlanProgressScreen
        progressId={progressIdParam as string}
        insetsBottom={insets.bottom}
        coverImage={plan.cover_image || undefined}
        completions={plan.completions ?? 0}
        visibility={plan.visibility}
        days={days}
        selectedDay={selectedDayNumber}
        selectedDayData={selectedDay}
        currentDayId={currentDayData?.id}
        totalDays={planTotalDays}
        missedCount={missedDays?.length || 0}
        members={planGroupMembersQuery.data}
        memberProgresses={groupPlanProgresses}
        items={dayItemsProgress?.items}
        itemsLoading={dayItemsProgressQuery.isLoading}
        toggleLoading={toggleMutation.isPending}
        openCommentsKey={
          reflectAndShareRequest?.progressId === progressIdParam &&
          reflectAndShareRequest.dayId === selectedDay?.id
            ? reflectAndShareRequest.token
            : undefined
        }
        onOpenCommentsConsumed={clearReflectAndShareRequest}
        refreshing={refreshing}
        planProgress={{
          ...planProgress,
          start_date: normalizedStartDate,
        }}
        onSelectDay={setSelectedDay}
        onRefresh={handleRefresh}
        onMissedDays={() => {
          setMissedDays(missedDays || []);
          router.push(`/app/plan_progress/${progressIdParam}/missedDays`);
        }}
        onParticipants={() =>
          router.push({
            pathname: `/app/devotional_detail/[planId]/participants`,
            params: {
              planId: plan.id ?? '',
              groupId: planProgress.group_id,
              totalDays: planTotalDays,
              progressId: planProgress.id,
            },
          })
        }
        onPressItem={handleItemPress}
        onToggleItem={(item) => {
          toggleMutation.mutate({
            item_id: item.id,
            item_type: item.item_type as DayItemType,
            item_key: item.item_key as string,
            completed: !item.completed,
          });
        }}
        devotionalItem={devotional}
      />

      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}>
        <Pressable className="absolute inset-0 bg-black/10" onPress={() => setMenuVisible(false)} />

        <View style={{ position: 'absolute', top: insets.top + 8, right: 16 }}>
          <View className="min-w-44 overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900">
            <TouchableOpacity
              onPress={handleInvitePress}
              className="flex-row items-center justify-center rounded-full py-3 px-4">
              <Ionicons
                name="person-add-outline"
                size={22}
                color={colorScheme === 'dark' ? '#fff' : '#000'}
              />
              <Text className="ml-3 text-base font-semibold text-black dark:text-white">
                {t('inviteOthers')}
              </Text>
            </TouchableOpacity>

            {isGroupOwner && (
              <TouchableOpacity
                onPress={() => {
                  setMenuVisible(false);
                  router.push({
                    pathname: '/app/plan_progress/[progressId]/report',
                    params: { progressId: progressIdParam as string },
                  });
                }}
                className="flex-row items-center px-4 py-3">
                <Ionicons
                  name="stats-chart-outline"
                  size={22}
                  color={colorScheme === 'dark' ? '#fff' : '#000'}
                />
                <Text className="ml-3 text-base font-semibold text-black dark:text-white">
                  {t('groupInsights')}
                </Text>
              </TouchableOpacity>
            )}

            {/* Focused Mode hides the Profile tab, so Settings is reached from here instead. */}
            {isFocusedHome ? (
              <TouchableOpacity
                onPress={() => {
                  setMenuVisible(false);
                  router.push('/app/settings');
                }}
                className="flex-row items-center px-4 py-3">
                <Ionicons
                  name="settings-outline"
                  size={22}
                  color={colorScheme === 'dark' ? '#fff' : '#000'}
                />
                <Text className="ml-3 text-base font-semibold text-black dark:text-white">
                  {t('settings', { ns: 'app' })}
                </Text>
              </TouchableOpacity>
            ) : null}

            {/* Stopping the plan would leave focused mode with nothing to show. */}
            {!isFocusedHome ? (
              <TouchableOpacity
                disabled={stopPlanProgressMutation.isPending}
                className={`flex-row items-center px-4 py-3 ${
                  stopPlanProgressMutation.isPending ? 'opacity-60' : ''
                }`}
                onPress={() => {
                  setMenuVisible(false);
                  handleStopPlanPress();
                }}>
                {stopPlanProgressMutation.isPending ? (
                  <ActivityIndicator size="small" color="#dc2626" />
                ) : (
                  <Ionicons name="trash-outline" size={22} color="#dc2626" />
                )}
                <Text className="ml-3 text-base font-semibold text-red-600">{t('stopPlan')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}
