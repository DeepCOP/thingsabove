import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/src/components/LoadingSpinner';
import { useFocusedModeNavigation } from '@/src/hooks/useFocusedMode';
import { useAcceptPlanInvite, useDeclinePlanInvite } from '@/src/hooks/useInviteFriends';
import { usePlanGroupInvitation, usePlanGroupInvitationMembers } from '@/src/hooks/usePlanGroup';
import { useMyPlanProgressPlans } from '@/src/hooks/usePlanProgress';
import dayjs, { formatShortDate } from '@/src/lib/dayjs';
import PlanInvitationScreen from '@/src/screens/PlanInvitationScreen';
import { useAuth } from '@/src/state/AuthContext';
import { useBible } from '@/src/state/BibleContext';
import { useAppStore } from '@/src/state/useAppStore';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Alert, Text, TouchableOpacity, View, useColorScheme } from 'react-native';

export default function PlanInvitation() {
  const { t, i18n } = useTranslation('plans');
  const { groupId, invitedBy, planId } = useLocalSearchParams<{
    groupId: string;
    invitedBy?: string;
    planId: string;
  }>();
  const { session, isGuest, loading: authLoading } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();

  const acceptMutation = useAcceptPlanInvite(groupId, planId, session?.user?.id);
  const declineMutation = useDeclinePlanInvite(groupId, session?.user?.id);
  const myPlanProgressPlansQuery = useMyPlanProgressPlans(session?.user?.id);
  const { openFocusedPlan } = useFocusedModeNavigation();

  const pendingInviteSetup = useAppStore((state) =>
    state.pendingInviteSetup?.groupId === groupId ? state.pendingInviteSetup : null,
  );
  const { versions } = useBible();
  const inviteVersionLabel = pendingInviteSetup?.versionId
    ? (versions.find((version) => version.id === pendingInviteSetup.versionId)?.shortLabel ??
      pendingInviteSetup.versionId)
    : undefined;

  const planGroupQuery = usePlanGroupInvitation(groupId);
  const planGroupMembersQuery = usePlanGroupInvitationMembers(groupId);
  const members = planGroupMembersQuery.data ?? [];
  const group = planGroupQuery.data;
  const currentUser = members?.find((member) => member.user_id === session?.user?.id);
  const existingProgress = myPlanProgressPlansQuery.data?.find(
    (progress) => progress.group_id === groupId && progress.plan_id === planId,
  );
  /** Applies the link's options; returns whether the link asks for focused mode. */
  const applyInviteSetup = () => {
    const userId = session?.user?.id;
    const { pendingInviteSetup: setup, ...store } = useAppStore.getState();

    if (!userId || !setup || setup.groupId !== groupId) return false;

    if (setup.versionId) {
      store.setPendingBibleVersion({
        userId,
        versionId: setup.versionId,
        savedAt: new Date().toISOString(),
      });
    }

    store.clearPendingInviteSetup();
    return setup.focusedMode;
  };

  const handleLeaveInvitation = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/app/(tabs)/PlansTab');
  };

  if (authLoading || planGroupQuery.isLoading) {
    return <LoadingSpinner />;
  }

  if (planGroupQuery.error || !group) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6 dark:bg-black">
        <Text className="text-lg font-semibold text-gray-900 dark:text-white">
          {t('loadInvitationError')}
        </Text>
        <Text className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
          {t('loadInvitationErrorHint')}
        </Text>
        <TouchableOpacity
          className="mt-5 rounded-full bg-black px-5 py-3 dark:bg-white"
          onPress={() => {
            planGroupQuery.refetch();
            planGroupMembersQuery.refetch();
          }}>
          <Text className="font-semibold text-white dark:text-black">{t('tryAgain')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const today = dayjs().startOf('day');
  const startDate = group?.start_date ? dayjs(group.start_date).startOf('day') : today;

  const diffDays = startDate.diff(today, 'day');
  const startDateLabel =
    diffDays > 0
      ? t('startsInDays', {
          count: diffDays,
          date: formatShortDate(startDate, i18n.resolvedLanguage),
        })
      : diffDays === 0
        ? t('startsToday')
        : t('startedDaysAgo', { count: Math.abs(diffDays) });

  return (
    <>
      <Stack.Screen
        options={{
          title: t('invitation'),
          headerBackVisible: false,
          headerLeft: () => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('leaveInvitation')}
              className="h-10 w-10 items-center justify-center"
              onPress={handleLeaveInvitation}>
              <Ionicons
                name="chevron-back"
                size={28}
                color={colorScheme === 'dark' ? '#fff' : '#111'}
              />
            </TouchableOpacity>
          ),
        }}
      />
      <PlanInvitationScreen
        firstName={group.inviter.first_name ?? ''}
        lastName={group.inviter.last_name ?? ''}
        inviterAvatar={group.inviter.avatar_url}
        planTitle={group.plan_title ?? undefined}
        planCover={group.plan_cover_image}
        totalDays={group.plan_total_days ?? undefined}
        isPrivatePlan={group.plan_visibility === 'private'}
        members={members}
        diffDays={diffDays}
        startDateLabel={startDateLabel}
        hasAccepted={!!currentUser}
        isGuest={isGuest}
        isAccepting={acceptMutation.isPending}
        isDeclining={declineMutation.isPending}
        isContinuing={myPlanProgressPlansQuery.isLoading}
        opensInFocusedMode={!!pendingInviteSetup?.focusedMode}
        inviteBibleVersionLabel={inviteVersionLabel}
        onAccept={() => {
          if (isGuest) {
            router.push({
              pathname: '/app/signin',
              params: {
                redirectPlanId: planId,
                redirectGroupId: groupId,
                ...(invitedBy ? { redirectInvitedBy: invitedBy } : {}),
              },
            } as Href);
            return;
          }

          acceptMutation.mutate(
            {
              startDate: group?.start_date ?? dayjs().format('YYYY-MM-DD'),
            },
            {
              onSuccess: (progress) => {
                if (!progress) return;
                if (applyInviteSetup()) {
                  openFocusedPlan(progress.id);
                  return;
                }

                router.replace({
                  pathname: '/app/plan_progress/[progressId]',
                  params: { progressId: progress.id },
                });
              },
              onError: () => {
                Alert.alert(t('joinGroupError'), t('loadInvitationErrorHint'));
                planGroupQuery.refetch();
              },
            },
          );
        }}
        onContinue={
          existingProgress?.progress_id
            ? () => {
                if (applyInviteSetup()) {
                  openFocusedPlan(existingProgress.progress_id);
                  return;
                }

                router.push({
                  pathname: '/app/plan_progress/[progressId]',
                  params: { progressId: existingProgress.progress_id },
                });
              }
            : undefined
        }
        onDecline={() => {
          if (pendingInviteSetup) {
            useAppStore.getState().clearPendingInviteSetup();
          }

          if (isGuest) {
            handleLeaveInvitation();
            return;
          }

          declineMutation.mutate(undefined, {
            onSuccess: () => {
              handleLeaveInvitation();
            },
          });
        }}
      />
    </>
  );
}
