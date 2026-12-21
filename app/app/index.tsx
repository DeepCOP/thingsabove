import { usePlanOnlyMode } from '@/src/hooks/usePlanOnlyMode';
import { getPlanOnlyHomeHref } from '@/src/lib/planOnlyMode';
import { useAppStore } from '@/src/state/useAppStore';
import { Redirect } from 'expo-router';

export default function Index() {
  const hasCompletedOnboarding = useAppStore((state) => state.hasCompletedOnboarding);
  const planOnly = usePlanOnlyMode();

  if (hasCompletedOnboarding && planOnly) {
    return <Redirect href={getPlanOnlyHomeHref(planOnly)} />;
  }

  return <Redirect href={hasCompletedOnboarding ? '/app/(tabs)/PlansTab' : '/app/onboarding'} />;
}
