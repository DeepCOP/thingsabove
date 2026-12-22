import { useTranslation } from 'react-i18next';
import { useFetchDevotionalPlanById } from '@/src/hooks/useDevotionalPlans';
import { usePlanRating } from '@/src/hooks/usePlanReactions';
import PlanCompleteScreen from '@/src/screens/PlanCompleteScreen';
import PlanUnavailable from '@/src/components/PlanUnavailable';
import { useFocusedMode } from '@/src/hooks/useFocusedMode';
import { getFocusedHomeHref } from '@/src/lib/focusedMode';
import { useAuth } from '@/src/state/AuthContext';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Share } from 'react-native';

export default function PlanComplete() {
  const { t } = useTranslation('plans');
  const { planId } = useLocalSearchParams<{ planId?: string | string[] }>();
  const resolvedPlanId = Array.isArray(planId) ? planId[0] : planId;
  const router = useRouter();
  // In focused mode a finished plan stays the app's only screen.
  const { homeProgressId } = useFocusedMode();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const { data: plan } = useFetchDevotionalPlanById(resolvedPlanId ?? '');
  const { currentRating, ratePlan, ratingLoading, ratingSaving } = usePlanRating(
    resolvedPlanId,
    userId,
  );

  const progressAnim = useRef(new Animated.Value(0)).current;
  const [animationComplete, setAnimationComplete] = useState(false);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1000,
      useNativeDriver: false,
    }).start(() => {
      setAnimationComplete(true);
    });
  }, [progressAnim]);

  if (plan === null) return <PlanUnavailable />;

  return (
    <PlanCompleteScreen
      plan={plan}
      progressAnim={progressAnim}
      animationComplete={animationComplete}
      currentRating={currentRating}
      ratingLoading={ratingLoading}
      ratingSaving={ratingSaving}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
          return;
        }
        if (homeProgressId) router.replace(getFocusedHomeHref(homeProgressId));
      }}
      focusedMode={!!homeProgressId}
      onBackToPlan={() => {
        // The finished plan is usually right behind this screen.
        if (router.canGoBack()) router.back();
        else if (homeProgressId) router.replace(getFocusedHomeHref(homeProgressId));
      }}
      onFindMorePlans={() => {
        router.replace({
          pathname: '/app/(tabs)/PlansTab',
          params: { section: 'find-plans' },
        });
      }}
      onRate={ratePlan}
      onShare={async () => {
        const content = t('completedShare', {
          title: plan?.title ?? '',
          url: `${process.env.EXPO_PUBLIC_BASE_URL}/app/devotional_detail/${plan?.id}`,
        });
        await Share.share({ message: content });
      }}
    />
  );
}
