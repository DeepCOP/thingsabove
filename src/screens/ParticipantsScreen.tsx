import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { ProgressBar } from '@/src/components/ProgressBar';
import ProfileIdentityRow from '@/src/components/ProfileIdentityRow';
import { PlanGroupMember, PlanProgress } from '@/src/types/types';
import { FlatList, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  members: PlanGroupMember[];
  totalDays: number;
  progresses: PlanProgress[];
  refreshing: boolean;
  onRefresh: () => void;
  onInvite: () => void;
  canInvite?: boolean;
  canManageRoles?: boolean;
  /** The group creator is always an owner, so their role can't be changed. */
  creatorId?: string | null;
  ownerCount?: number;
  roleUpdatePending?: boolean;
  onManageMember?: (member: PlanGroupMember) => void;
};

export default function ParticipantsScreen({
  members,
  totalDays,
  progresses,
  refreshing,
  onRefresh,
  onInvite,
  canInvite = false,
  canManageRoles = false,
  creatorId,
  ownerCount = 0,
  roleUpdatePending = false,
  onManageMember,
}: Props) {
  const { t } = useTranslation('plans');
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();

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
          const isOwner = item.role === 'owner';
          // Nothing to offer for the creator or the last owner: neither can be demoted.
          const canManage =
            canManageRoles &&
            !!onManageMember &&
            item.user_id !== creatorId &&
            (!isOwner || ownerCount > 1);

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
                {isOwner && (
                  <View className="mr-2 rounded-full bg-black px-2 py-0.5 dark:bg-white">
                    <Text className="text-xs font-semibold text-white dark:text-black">
                      {t('groupOwner')}
                    </Text>
                  </View>
                )}
                <Text className="font-semibold text-green-600">{percentage.toFixed(2)}%</Text>
                {canManage && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={t('manageGroupMember')}
                    disabled={roleUpdatePending}
                    onPress={() => onManageMember?.(item)}
                    className={`ml-2 h-8 w-8 items-center justify-center ${
                      roleUpdatePending ? 'opacity-50' : ''
                    }`}>
                    <Ionicons
                      name="ellipsis-horizontal"
                      size={20}
                      color={colorScheme === 'dark' ? '#fff' : '#111'}
                    />
                  </TouchableOpacity>
                )}
              </View>

              {progress && <ProgressBar percentage={percentage} />}
            </View>
          );
        }}
      />

      {canInvite && (
        <TouchableOpacity
          onPress={onInvite}
          className="bg-black dark:bg-white py-4 rounded-full mt-4 mb-6">
          <Text className="text-white dark:text-black text-center font-semibold">
            {t('inviteOthers')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
