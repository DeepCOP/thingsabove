import LoadingSpinner from '@/src/components/LoadingSpinner';
import {
  countPlanGroupOwners,
  isPlanGroupOwner,
  usePlanGroup,
  usePlanGroupMembers,
  useSetPlanGroupMemberRole,
} from '@/src/hooks/usePlanGroup';
import { useGroupPlanProgressList } from '@/src/hooks/usePlanProgress';
import ParticipantsScreen from '@/src/screens/ParticipantsScreen';
import { useAuth } from '@/src/state/AuthContext';
import { PlanGroupMember } from '@/src/types/types';
import { getDisplayName } from '@/src/utils';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Participants() {
  const { t } = useTranslation('plans');
  const { planId, groupId, progressId, totalDays } = useLocalSearchParams<{
    planId: string;
    groupId: string;
    totalDays: string;
    progressId: string;
  }>();
  const router = useRouter();
  const { session } = useAuth();
  const currentUserId = session?.user?.id;

  const planGroupQuery = usePlanGroup(groupId as string);
  const planGroupMembersQuery = usePlanGroupMembers(groupId as string);
  const usersIds = useMemo(() => {
    return planGroupMembersQuery.data?.map((member) => member.user_id) || [];
  }, [planGroupMembersQuery.data]);
  const usersPlanProgresses = useGroupPlanProgressList(usersIds, groupId as string);
  const setRoleMutation = useSetPlanGroupMemberRole(groupId as string);
  const [refreshing, setRefreshing] = useState(false);

  const insets = useSafeAreaInsets();

  const canManageRoles = isPlanGroupOwner(planGroupMembersQuery.data, currentUserId);
  const ownerCount = countPlanGroupOwners(planGroupMembersQuery.data);

  const onRefresh = async () => {
    setRefreshing(true);

    await planGroupMembersQuery.refetch();
    await usersPlanProgresses.refetch();

    setRefreshing(false);
  };

  const onManageMember = (member: PlanGroupMember) => {
    const isSelf = member.user_id === currentUserId;
    const nextRole = member.role === 'owner' ? 'member' : 'owner';
    const name = getDisplayName({
      firstName: member.profiles.first_name,
      lastName: member.profiles.last_name,
    });
    const actionLabel =
      nextRole === 'owner'
        ? t('makeGroupOwner')
        : isSelf
          ? t('stepDownAsGroupOwner')
          : t('removeGroupOwner');

    Alert.alert(name, undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: actionLabel,
        style: nextRole === 'member' ? 'destructive' : 'default',
        onPress: () =>
          setRoleMutation.mutate(
            { userId: member.user_id, role: nextRole },
            { onError: () => Alert.alert(t('groupRoleUpdateFailed')) },
          ),
      },
    ]);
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
      canInvite={canManageRoles}
      canManageRoles={canManageRoles}
      creatorId={planGroupQuery.data?.created_by}
      ownerCount={ownerCount}
      roleUpdatePending={setRoleMutation.isPending}
      onManageMember={onManageMember}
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
