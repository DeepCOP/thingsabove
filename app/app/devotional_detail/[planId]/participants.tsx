import LoadingSpinner from '@/src/components/LoadingSpinner';
import {
  usePlanGroup,
  usePlanGroupMembers,
  useRemovePlanGroupMember,
} from '@/src/hooks/usePlanGroup';
import { useGroupPlanProgressList } from '@/src/hooks/usePlanProgress';
import ParticipantsScreen from '@/src/screens/ParticipantsScreen';
import { useAuth } from '@/src/state/AuthContext';
import { PlanGroupMember } from '@/src/types/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Participants() {
  const { planId, groupId, progressId, totalDays } = useLocalSearchParams<{
    planId: string;
    groupId: string;
    totalDays: string;
    progressId: string;
  }>();
  const { t } = useTranslation('plans');
  const { session } = useAuth();
  const router = useRouter();

  const planGroupQuery = usePlanGroup(groupId as string);
  const removeMemberMutation = useRemovePlanGroupMember(groupId as string);
  const planGroupMembersQuery = usePlanGroupMembers(groupId as string);
  const usersIds = useMemo(() => {
    return planGroupMembersQuery.data?.map((member) => member.user_id) || [];
  }, [planGroupMembersQuery.data]);
  const usersPlanProgresses = useGroupPlanProgressList(usersIds, groupId as string);
  const [refreshing, setRefreshing] = useState(false);

  const insets = useSafeAreaInsets();

  const ownerId = planGroupQuery.data?.created_by;
  const isGroupOwner = !!ownerId && ownerId === session?.user.id;

  const handleRemoveMember = (member: PlanGroupMember, name: string) => {
    Alert.alert(t('removeMemberTitle', { name }), t('removeMemberMessage'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('removeMember'),
        style: 'destructive',
        onPress: () => {
          removeMemberMutation.mutate(member.user_id, {
            onError: (error) => {
              console.error('Error removing group member:', error);
              Alert.alert(t('removeMemberError'), t('pleaseTryAgain'));
            },
          });
        },
      },
    ]);
  };

  const onRefresh = async () => {
    setRefreshing(true);

    await planGroupMembersQuery.refetch();
    await usersPlanProgresses.refetch();

    setRefreshing(false);
  };

  if (planGroupMembersQuery.isLoading) {
    return (
      <LoadingSpinner style={{ marginTop: 30 }} ViewStyles={{ paddingBottom: insets.bottom }} />
    );
  }

  return (
    <ParticipantsScreen
      members={planGroupMembersQuery.data || []}
      totalDays={Number(totalDays)}
      progresses={usersPlanProgresses.data || []}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ownerId={ownerId}
      removingUserId={removeMemberMutation.isPending ? removeMemberMutation.variables : undefined}
      onRemoveMember={isGroupOwner ? handleRemoveMember : undefined}
      onInvite={() =>
        router.push({
          pathname: '/app/devotional_detail/[planId]/invite-friends',
          params: {
            planId,
            groupId,
            progressId,
          },
        })
      }
    />
  );
}
