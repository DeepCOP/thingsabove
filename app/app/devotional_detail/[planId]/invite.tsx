import LoadingSpinner from '@/src/components/LoadingSpinner';
import { useRememberInviteLinkSetup } from '@/src/hooks/useRememberInviteLinkSetup';
import { parseInviteLinkSetup } from '@/src/lib/planOnlyMode';
import { useAuth } from '@/src/state/AuthContext';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';

export default function PlanInviteHandoff() {
  const { planId, groupId, invitedBy, view, version } = useLocalSearchParams<{
    planId: string;
    groupId: string;
    invitedBy?: string;
    view?: string;
    version?: string;
  }>();
  const { session, loading } = useAuth();
  const router = useRouter();
  const linkSetup = useMemo(() => parseInviteLinkSetup({ view, version }), [view, version]);

  useRememberInviteLinkSetup(groupId, linkSetup);

  useEffect(() => {
    if (loading || !planId || !groupId) return;

    if (session) {
      router.replace({
        pathname: '/app/devotional_detail/[planId]/invitation',
        params: {
          planId,
          groupId,
          ...(invitedBy ? { invitedBy } : {}),
        },
      } as Href);
      return;
    }

    router.replace({
      pathname: '/app/signin',
      params: {
        redirectPlanId: planId,
        redirectGroupId: groupId,
        ...(invitedBy ? { redirectInvitedBy: invitedBy } : {}),
      },
    } as Href);
  }, [loading, session, planId, groupId, invitedBy, router]);

  return <LoadingSpinner />;
}
