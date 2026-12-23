import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TouchableOpacity, useColorScheme, View } from 'react-native';

import LoadingSpinner from '@/src/components/LoadingSpinner';
import { useFetchDevotionalPlanById } from '@/src/hooks/useDevotionalPlans';
import { isPlanGroupOwner, usePlanGroup, usePlanGroupMembers } from '@/src/hooks/usePlanGroup';
import {
  useDevotionalDays,
  useGroupPlanProgressList,
  usePlanProgress,
} from '@/src/hooks/usePlanProgress';
import { buildGroupReport } from '@/src/lib/groupReport';
import GroupReportScreen, { canShareReportImage } from '@/src/screens/GroupReportScreen';
import { useAuth } from '@/src/state/AuthContext';

export default function GroupReport() {
  const { t } = useTranslation('plans');
  const { progressId } = useLocalSearchParams<{ progressId: string }>();
  const { session, loading: sessionLoading } = useAuth();
  const userId = session?.user?.id;

  const { planProgressQuery } = usePlanProgress(progressId, userId);
  const planProgress = planProgressQuery.data;
  const planGroupQuery = usePlanGroup(planProgress?.group_id ?? '');
  const group = planGroupQuery.data;
  const membersQuery = usePlanGroupMembers(planProgress?.group_id ?? '');
  const isOwner = isPlanGroupOwner(membersQuery.data, userId);

  if (
    sessionLoading ||
    planProgressQuery.isLoading ||
    planGroupQuery.isLoading ||
    membersQuery.isLoading
  ) {
    return <LoadingSpinner style={{ marginTop: 30 }} />;
  }

  if (!userId || !planProgress?.group_id || !group) {
    return <Message text={t('planNotFound')} />;
  }

  if (!isOwner) {
    return <Message text={t('reportOwnerOnly')} />;
  }

  return (
    <OwnerGroupReport
      groupId={planProgress.group_id}
      planId={planProgress.plan_id ?? ''}
      userId={userId}
      startDate={group.start_date ?? planProgress.start_date ?? null}
      refetchGroup={planGroupQuery.refetch}
    />
  );
}

/** Only mounted for group owners, so the progress queries never run for anyone else. */
function OwnerGroupReport({
  groupId,
  planId,
  userId,
  startDate,
  refetchGroup,
}: {
  groupId: string;
  planId: string;
  userId: string;
  startDate: string | null;
  refetchGroup: () => Promise<unknown>;
}) {
  const { t } = useTranslation('plans');
  const colorScheme = useColorScheme();
  const [refreshing, setRefreshing] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);

  const membersQuery = usePlanGroupMembers(groupId);
  const memberIds = useMemo(
    () => membersQuery.data?.map((member) => member.user_id).filter(Boolean) ?? [],
    [membersQuery.data],
  );
  const progressesQuery = useGroupPlanProgressList(memberIds, groupId);
  const planQuery = useFetchDevotionalPlanById(planId);
  const daysQuery = useDevotionalDays(planId, userId);

  const plan = planQuery.data;
  const totalDays = plan?.total_days ?? daysQuery.data?.length ?? 0;

  const report = useMemo(() => {
    if (!startDate || !membersQuery.data) return null;

    return buildGroupReport({
      members: membersQuery.data,
      progresses: progressesQuery.data ?? [],
      startDate,
      totalDays,
    });
  }, [membersQuery.data, progressesQuery.data, startDate, totalDays]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([refetchGroup(), membersQuery.refetch(), progressesQuery.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  if (
    membersQuery.isLoading ||
    progressesQuery.isLoading ||
    planQuery.isLoading ||
    daysQuery.isLoading
  ) {
    return <LoadingSpinner style={{ marginTop: 30 }} />;
  }

  if (!report) {
    return <Message text={t('planNotFound')} />;
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: canShareReportImage
            ? () => (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={t('reportShare')}
                  className="h-10 w-10 items-center justify-center"
                  onPress={() => setPreviewVisible(true)}>
                  <Ionicons
                    name="share-outline"
                    size={22}
                    color={colorScheme === 'dark' ? '#fff' : '#111'}
                  />
                </TouchableOpacity>
              )
            : undefined,
        }}
      />
      <GroupReportScreen
        report={report}
        planTitle={plan?.title ?? ''}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        previewVisible={previewVisible}
        onOpenPreview={() => setPreviewVisible(true)}
        onClosePreview={() => setPreviewVisible(false)}
      />
    </>
  );
}

function Message({ text }: { text: string }) {
  return (
    <View className="flex-1 items-center justify-center bg-white px-6 dark:bg-black">
      <Text className="text-center text-gray-700 dark:text-neutral-200">{text}</Text>
    </View>
  );
}
