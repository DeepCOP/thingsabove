import { useFocusedMode } from '@/src/hooks/useFocusedMode';
import { getFocusedHomeHref } from '@/src/lib/focusedMode';
import { useAppStore } from '@/src/state/useAppStore';
import { Redirect } from 'expo-router';

export default function Index() {
  const hasCompletedOnboarding = useAppStore((state) => state.hasCompletedOnboarding);
  const focused = useFocusedMode();

  // Focused Mode needs a signed-in account, and onboarding would show screens it hides.
  if (focused.progressId) {
    return <Redirect href={getFocusedHomeHref(focused.progressId)} />;
  }

  return (
    <Redirect
      href={hasCompletedOnboarding || focused.enabled ? '/app/(tabs)/PlansTab' : '/app/onboarding'}
    />
  );
}
