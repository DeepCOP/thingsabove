import LoadingSpinner from '@/src/components/LoadingSpinner';
import { useFocusedMode } from '@/src/hooks/useFocusedMode';
import { getFocusedHomeHref } from '@/src/lib/focusedMode';
import { useAppStore } from '@/src/state/useAppStore';
import { Redirect } from 'expo-router';

export default function Index() {
  const hasCompletedOnboarding = useAppStore((state) => state.hasCompletedOnboarding);
  const focused = useFocusedMode();

  if (hasCompletedOnboarding && focused.homeProgressId) {
    return <Redirect href={getFocusedHomeHref(focused.homeProgressId)} />;
  }

  if (hasCompletedOnboarding && focused.resolving) {
    return <LoadingSpinner />;
  }

  return <Redirect href={hasCompletedOnboarding ? '/app/(tabs)/PlansTab' : '/app/onboarding'} />;
}
