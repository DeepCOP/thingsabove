import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PlanVisibilityBadge from '../components/PlanVisibilityBadge';
import UserAvatar from '../components/UserAvatar';

type Props = {
  firstName: string;
  lastName: string;
  inviterAvatar?: string | null;

  planTitle?: string;
  planCover?: string | null;
  totalDays?: number;
  isPrivatePlan?: boolean;

  members?: any[];
  diffDays: number;
  startDateLabel: string;

  hasAccepted: boolean;
  isGuest: boolean;
  isAccepting: boolean;
  isDeclining: boolean;
  isContinuing?: boolean;

  /** The invite link turns on plan-only view for whoever joins with it. */
  opensInPlanOnlyView?: boolean;
  /** The Bible version the invite link sets, as a short label such as "NIV". */
  inviteBibleVersionLabel?: string;

  onAccept: () => void;
  onContinue?: () => void;
  onDecline: () => void;
};

export default function PlanInvitationScreen({
  firstName,
  lastName,
  inviterAvatar,
  planTitle,
  planCover,
  totalDays,
  isPrivatePlan = false,
  members,
  startDateLabel,
  hasAccepted,
  isAccepting,
  isDeclining,
  isContinuing,
  opensInPlanOnlyView = false,
  inviteBibleVersionLabel,
  onAccept,
  onContinue,
  onDecline,
}: Props) {
  const { t } = useTranslation('plans');
  const insets = useSafeAreaInsets();
  const inviterName = [firstName, lastName].filter(Boolean).join(' ').trim();
  const isBusy = isAccepting || isDeclining;
  const iconColor = useColorScheme() === 'dark' ? '#e5e7eb' : '#111827';
  const hasLinkSetup = opensInPlanOnlyView || !!inviteBibleVersionLabel;

  return (
    <View className="flex-1 bg-white dark:bg-black px-6 ">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 125 + insets.bottom, paddingTop: 24 }}
        showsVerticalScrollIndicator={false}>
        {/* Avatar */}
        <View className="items-center mb-6">
          <UserAvatar uri={inviterAvatar} first_name={firstName} last_name={lastName} size={96} />
        </View>

        {/* Invitation text */}
        <Text className="text-center dark:text-white text-lg mb-6">
          {t('invitationMessage', { name: inviterName })}
        </Text>

        {/* Plan Card */}
        <View className="bg-neutral-300 dark:bg-neutral-800 rounded-2xl p-4 mb-10">
          {planCover ? (
            <Image source={{ uri: planCover }} className="w-full h-44 rounded-lg" />
          ) : (
            <View className="w-full h-44 bg-gray-300 dark:bg-neutral-800" />
          )}

          <Text className="dark:text-white text-lg font-semibold mt-3">{planTitle}</Text>
          <View className="mb-3 mt-1 flex-row items-center gap-2">
            <Text className="dark:text-gray-400 text-sm">
              {t('days', { count: totalDays ?? 0 })}
            </Text>
            <PlanVisibilityBadge visibility={isPrivatePlan ? 'private' : null} />
          </View>

          {/* Participants */}
          <Text className="dark:text-gray-400 text-sm mb-1">{t('participants')}</Text>
          <View className="flex-row mb-3">
            {members?.slice(0, 3).map((m) => (
              <View
                key={m.user_id}
                className="w-8 h-8 rounded-full border dark:border-white mr-2 items-center justify-center">
                <UserAvatar
                  uri={m.profiles?.avatar_url}
                  first_name={m.profiles?.first_name}
                  last_name={m.profiles?.last_name}
                  size={32}
                />
              </View>
            ))}
          </View>

          {/* Start date */}
          <Text className="dark:text-gray-400 text-sm">{startDateLabel}</Text>
        </View>

        {hasLinkSetup ? (
          <View className="mb-6 rounded-2xl border border-gray-200 p-4 dark:border-neutral-800">
            <Text className="mb-3 text-sm font-semibold text-gray-900 dark:text-white">
              {t('inviteLinkSetsUp')}
            </Text>
            {opensInPlanOnlyView ? (
              <View className="flex-row items-start">
                <Ionicons
                  name="phone-portrait-outline"
                  size={20}
                  color={iconColor}
                  accessible={false}
                />
                <View className="ml-3 flex-1">
                  <Text className="font-semibold text-gray-900 dark:text-white">
                    {t('planOnlyView')}
                  </Text>
                  <Text className="mt-1 text-sm leading-5 text-gray-600 dark:text-gray-400">
                    {t('inviteOpensInPlanOnlyView')}
                  </Text>
                </View>
              </View>
            ) : null}
            {inviteBibleVersionLabel ? (
              <View className={`flex-row items-start${opensInPlanOnlyView ? ' mt-4' : ''}`}>
                <Ionicons name="book-outline" size={20} color={iconColor} accessible={false} />
                <View className="ml-3 flex-1">
                  <Text className="font-semibold text-gray-900 dark:text-white">
                    {t('inviteBibleVersionTitle', { version: inviteBibleVersionLabel })}
                  </Text>
                  <Text className="mt-1 text-sm leading-5 text-gray-600 dark:text-gray-400">
                    {t('inviteBibleVersionNotice')}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {/* Actions */}
      {!hasAccepted ? (
        <View className="absolute left-0 right-0 px-6" style={{ bottom: insets.bottom + 20 }}>
          <TouchableOpacity
            onPress={onAccept}
            disabled={isBusy}
            className="bg-black dark:bg-white py-2 rounded-full mb-3">
            {isAccepting ? (
              <ActivityIndicator color="#9ca3af" />
            ) : (
              <Text className="text-center font-semibold text-lg dark:text-black text-white">
                {t('accept')}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onDecline}
            disabled={isBusy}
            className="py-2 rounded-full bg-gray-300 dark:bg-neutral-600">
            {isDeclining ? (
              <ActivityIndicator color="#6b7280" />
            ) : (
              <Text className="text-center text-lg dark:text-white">{t('decline')}</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View className="absolute left-0 right-0 px-6" style={{ bottom: insets.bottom + 20 }}>
          <TouchableOpacity
            onPress={onContinue}
            disabled={!onContinue || isContinuing}
            className={`rounded-full py-3 ${!onContinue || isContinuing ? 'bg-gray-300 dark:bg-neutral-600' : 'bg-black dark:bg-white'}`}>
            {isContinuing ? (
              <ActivityIndicator color="#9ca3af" />
            ) : (
              <Text
                className={`text-center text-lg font-semibold ${!onContinue ? 'text-gray-600 dark:text-gray-300' : 'text-white dark:text-black'}`}>
                {t('continueToPlan')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
