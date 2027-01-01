import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { ProgressBar } from '@/src/components/ProgressBar';
import ProfileIdentityRow from '@/src/components/ProfileIdentityRow';
import { PlanGroupMember, PlanProgress } from '@/src/types/types';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  members: PlanGroupMember[];
  totalDays: number;
  progresses: PlanProgress[];
  refreshing: boolean;
  onRefresh: () => void;
  onInvite: () => void;
  ownerId?: string;
  /** The member being removed right now. */
  removingUserId?: string;
  /** Set only for the group owner. */
  onRemoveMember?: (member: PlanGroupMember, name: string) => void;
};

export default function ParticipantsScreen({
  members,
  totalDays,
  progresses,
  refreshing,
  onRefresh,
  onInvite,
  ownerId,
  removingUserId,
  onRemoveMember,
}: Props) {
  const { t } = useTranslation('plans');
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-white dark:bg-black px-4" style={{ paddingBottom: insets.bottom }}>
      <FlatList
        data={members}
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const progress = progresses.find((p) => p.user_id === item.user_id);

          const completed = progress?.completed_days?.length || 0;
          const percentage = (completed / Math.max(totalDays, 1)) * 100;

          const name =
            [item.profiles.first_name, item.profiles.last_name].filter(Boolean).join(' ').trim() ||
            t('unknownUser', { ns: 'community' });

          return (
            <View className="mb-3 rounded-xl bg-gray-100 p-3 dark:bg-neutral-900">
              <View className="mb-2 flex-row items-center">
                <ProfileIdentityRow
                  className="flex-1"
                  first_name={item.profiles.first_name}
                  last_name={item.profiles.last_name}
                  size={40}
                  subtitle={t('completedDays', { completed, total: totalDays })}
                  subtitleClassName="mt-0.5 text-xs text-gray-700 dark:text-neutral-200"
                  titleClassName="font-semibold dark:text-white"
                  uri={item.profiles.avatar_url}
                  userId={item.user_id}
                />
                <Text className="font-semibold text-green-600">{percentage.toFixed(2)}%</Text>
                {onRemoveMember && item.user_id !== ownerId ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={t('removeMemberLabel', { name })}
                    className="ml-2 h-10 w-10 items-center justify-center"
                    disabled={!!removingUserId}
                    onPress={() => onRemoveMember(item, name)}>
                    {removingUserId === item.user_id ? (
                      <ActivityIndicator size="small" color="#dc2626" />
                    ) : (
                      <Ionicons name="person-remove-outline" size={20} color="#dc2626" />
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>

              {progress && <ProgressBar percentage={percentage} />}
            </View>
          );
        }}
      />

      <TouchableOpacity
        onPress={onInvite}
        className="bg-black dark:bg-white py-4 rounded-full mt-4 mb-6">
        <Text className="text-white dark:text-black text-center font-semibold">
          {t('inviteOthers')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
