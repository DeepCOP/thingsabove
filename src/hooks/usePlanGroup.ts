import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../state/AuthContext';
import { COMMUNITY_STALE_TIME } from '../lib/queryCache';
import { cacheStaleTime } from '../lib/queryCachePolicy';
import { groupProgressKey } from '../lib/queryKeys';
import { removePlanGroupMember } from '../api/mutations';
import {
  fetchPlanGroupByGroupId,
  fetchPlanGroupInvitation,
  fetchPlanGroupInvitationMembers,
  fetchPlanGroupMembers,
  fetchPlanGroupRemovedUserIds,
} from '../api/groupQueries';

export function usePlanGroup(groupId: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['plan_group', groupId, session?.user.id ?? 'guest'],
    enabled: !!groupId,
    queryFn: async () => await fetchPlanGroupByGroupId({ groupId }),
  });
}

export function usePlanGroupMembers(groupId: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['plan_group_members', groupId, session?.user.id ?? 'guest'],
    enabled: !!groupId,
    staleTime: cacheStaleTime(COMMUNITY_STALE_TIME),
    queryFn: async () => await fetchPlanGroupMembers({ groupId }),
  });
}

export function usePlanGroupRemovedUserIds(groupId: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['plan_group_removed_user_ids', groupId, session?.user.id ?? 'guest'],
    enabled: !!groupId,
    queryFn: async () => await fetchPlanGroupRemovedUserIds({ groupId }),
  });
}

export function useRemovePlanGroupMember(groupId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => await removePlanGroupMember({ groupId, userId }),
    // Returned so the row stays busy until the list no longer shows the person.
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['plan_group_members', groupId] }),
        qc.invalidateQueries({ queryKey: ['plan_group_invitation_members', groupId] }),
        qc.invalidateQueries({ queryKey: ['plan_group_removed_user_ids', groupId] }),
        qc.invalidateQueries({ queryKey: groupProgressKey(groupId) }),
      ]),
  });
}

export function usePlanGroupInvitation(groupId: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['plan_group_invitation', groupId, session?.user.id ?? 'guest'],
    enabled: !!groupId,
    queryFn: async () => await fetchPlanGroupInvitation({ groupId }),
  });
}

export function usePlanGroupInvitationMembers(groupId: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['plan_group_invitation_members', groupId, session?.user.id ?? 'guest'],
    enabled: !!groupId,
    staleTime: cacheStaleTime(COMMUNITY_STALE_TIME),
    queryFn: async () => await fetchPlanGroupInvitationMembers({ groupId }),
  });
}
