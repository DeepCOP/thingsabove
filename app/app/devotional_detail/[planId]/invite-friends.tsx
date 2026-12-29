import { useTranslation } from 'react-i18next';
import InviteLinkOptions from '@/src/components/InviteLinkOptions';
import LoadingSpinner from '@/src/components/LoadingSpinner';
import PlanUnavailable from '@/src/components/PlanUnavailable';
import { fetchPlanGroupInviteCode } from '@/src/api/groupQueries';
import { useCreatePlanGroup } from '@/src/hooks/useCreatePlanGroup';
import { useFetchDevotionalPlanById } from '@/src/hooks/useDevotionalPlans';
import { useFriends } from '@/src/hooks/useFriends';
import { useInviteFriends } from '@/src/hooks/useInviteFriends';
import { usePlanGroupMembers, usePlanGroupRemovedUserIds } from '@/src/hooks/usePlanGroup';
import { useProfile } from '@/src/hooks/useProfile';
import { EMPTY_INVITE_LINK_SETUP, type InviteLinkSetup } from '@/src/lib/focusedMode';
import { buildPlanInvitationMessage } from '@/src/lib/planShare';
import InviteFriendsScreen from '@/src/screens/InviteFriendsScreen';
import { useAuth } from '@/src/state/AuthContext';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const getInviterName = (firstName?: string | null, lastName?: string | null) => {
  const value = [firstName, lastName].filter(Boolean).join(' ').trim();
  return value || undefined;
};

export default function InviteFriends() {
  const { t } = useTranslation('plans');
  const { session } = useAuth();
  const { planId, startDate, groupId, progressId } = useLocalSearchParams<{
    planId: string;
    startDate?: string;
    groupId?: string;
    progressId?: string;
  }>();
  const router = useRouter();
  const [currentGroupId, setCurrentGroupId] = useState(groupId);
  const [currentProgressId, setCurrentProgressId] = useState(progressId);
  const [currentInviteCode, setCurrentInviteCode] = useState<string>();
  const [isSharing, setIsSharing] = useState(false);
  const [linkSetup, setLinkSetup] = useState<InviteLinkSetup>(EMPTY_INVITE_LINK_SETUP);

  const friendsQuery = useFriends(session!.user.id);
  const planQuery = useFetchDevotionalPlanById(planId);
  const viewerProfileQuery = useProfile(session?.user?.id);
  const inviteFriendsToExistingGroup = useInviteFriends(currentGroupId ?? '');
  const planGroupMembersQuery = usePlanGroupMembers(currentGroupId ?? '');
  const removedUserIdsQuery = usePlanGroupRemovedUserIds(currentGroupId ?? '');
  const [selected, setSelected] = useState<string[]>([]);
  const insets = useSafeAreaInsets();
  const createPlanGroupMutation = useCreatePlanGroup();

  if (planQuery.data === null) return <PlanUnavailable />;

  if (
    planQuery.isLoading ||
    friendsQuery.isLoading ||
    (!!groupId && (planGroupMembersQuery.isLoading || removedUserIdsQuery.isLoading))
  ) {
    return (
      <LoadingSpinner style={{ marginTop: 30 }} ViewStyles={{ paddingBottom: insets.bottom }} />
    );
  }

  const friends =
    friendsQuery.data?.filter((friend) => {
      return (
        !planGroupMembersQuery.data?.some((member) => member.user_id === friend.id) &&
        !removedUserIdsQuery.data?.includes(friend.id)
      );
    }) || [];

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const isSubmitting =
    inviteFriendsToExistingGroup.isPending || (createPlanGroupMutation.isPending && !isSharing);
  const submitLabel =
    selected.length > 0
      ? t('inviteFriends', { count: selected.length })
      : currentGroupId
        ? t('continueToPlan')
        : t('inviteFriendsLater');

  const openGroupPlan = (progressIdToOpen: string, nextGroupId?: string) => {
    router.replace({
      pathname: '/app/plan_progress/[progressId]',
      params: {
        progressId: progressIdToOpen,
        ...(nextGroupId ? { groupId: nextGroupId, planId } : {}),
      },
    });
  };

  const ensureGroupForShare = async () => {
    if (currentGroupId) {
      return currentGroupId;
    }

    if (!startDate || !session?.user?.id || !planId) {
      throw new Error(t('missingGroupDetails'));
    }

    const progress = await createPlanGroupMutation.mutateAsync({
      plan_id: planId,
      invited_user_ids: [],
      user_id: session.user.id,
      start_date: startDate,
    });

    if (!progress.group_id) {
      throw new Error(t('createShareGroupError'));
    }

    setCurrentGroupId(progress.group_id);
    setCurrentProgressId(progress.id);
    setCurrentInviteCode(undefined);

    return progress.group_id;
  };

  const ensureInviteCodeForShare = async (shareGroupId: string) => {
    if (currentInviteCode) {
      return currentInviteCode;
    }

    const inviteCode = await fetchPlanGroupInviteCode({ groupId: shareGroupId });
    setCurrentInviteCode(inviteCode);

    return inviteCode;
  };

  const handleShareInviteLink = async () => {
    try {
      setIsSharing(true);
      const shareGroupId = await ensureGroupForShare();
      const inviteCode = await ensureInviteCodeForShare(shareGroupId);
      const inviterName = getInviterName(
        viewerProfileQuery.data?.first_name,
        viewerProfileQuery.data?.last_name,
      );

      await Share.share({
        message: buildPlanInvitationMessage({
          inviteCode,
          inviterName,
          planTitle: planQuery.data?.title,
          setup: linkSetup,
        }),
      });
    } catch (error) {
      console.error('Error sharing plan invitation:', error);
      Alert.alert(t('shareInviteError'), t('pleaseTryAgain'));
    } finally {
      setIsSharing(false);
    }
  };

  const handleSubmit = () => {
    if (currentGroupId) {
      if (selected.length === 0) {
        if (!currentProgressId) {
          Alert.alert(t('openGroupError'), t('pleaseTryAgain'));
          return;
        }

        openGroupPlan(currentProgressId, currentGroupId);
        return;
      }

      inviteFriendsToExistingGroup.mutate(selected, {
        onSuccess: () => {
          if (!currentProgressId) {
            Alert.alert(t('openGroupError'), t('pleaseTryAgain'));
            return;
          }

          openGroupPlan(currentProgressId, currentGroupId);
        },
      });
      return;
    }

    if (!startDate || !session?.user?.id || !planId) {
      Alert.alert(t('createGroupError'), t('pleaseTryAgain'));
      return;
    }

    createPlanGroupMutation.mutate(
      {
        plan_id: planId,
        invited_user_ids: selected,
        user_id: session.user.id,
        start_date: startDate,
      },
      {
        onSuccess: (progress) => {
          const nextGroupId = progress.group_id ?? undefined;

          setCurrentGroupId(nextGroupId);
          setCurrentProgressId(progress.id);
          openGroupPlan(progress.id, nextGroupId);
        },
      },
    );
  };

  return (
    <InviteFriendsScreen
      friends={friends}
      selected={selected}
      isSubmitting={isSubmitting}
      isSharing={isSharing}
      submitLabel={submitLabel}
      linkOptions={
        <InviteLinkOptions
          value={linkSetup}
          onChange={setLinkSetup}
          planTitle={planQuery.data?.title}
          disabled={isSharing}
        />
      }
      onToggle={toggle}
      onSelectAll={() => setSelected(friends.map((f) => f.id))}
      onClearSelection={() => setSelected([])}
      onShareInviteLink={handleShareInviteLink}
      onAddFriend={() =>
        router.push({
          pathname: '/app/(tabs)/CommunityTab',
          params: { section: 'friends' },
        })
      }
      onSubmit={handleSubmit}
    />
  );
}
