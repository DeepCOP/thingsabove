import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ProfileIdentityRow from '../components/ProfileIdentityRow';

type Friend = {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string | null;
};

type Props = {
  friends: Friend[];
  selected: string[];
  isSubmitting: boolean;
  isSharing: boolean;
  submitLabel: string;
  /** Options for the shared invite link, shown under the intro card. */
  linkOptions?: ReactNode;

  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onSubmit: () => void;
  onShareInviteLink: () => void;
  onAddFriend: () => void;
};

export default function InviteFriendsScreen({
  friends,
  selected,
  isSubmitting,
  isSharing,
  submitLabel,
  linkOptions,
  onToggle,
  onSelectAll,
  onClearSelection,
  onSubmit,
  onShareInviteLink,
  onAddFriend,
}: Props) {
  const { t } = useTranslation('plans');
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const submitIndicatorColor = colorScheme === 'dark' ? '#000000' : '#ffffff';
  const shareIndicatorColor = colorScheme === 'dark' ? '#ffffff' : '#111111';
  const isAnyActionPending = isSubmitting || isSharing;

  const renderButtonContent = ({
    label,
    loading,
    indicatorColor,
    textClassName,
  }: {
    label: string;
    loading: boolean;
    indicatorColor: string;
    textClassName: string;
  }) => (
    <View className="items-center justify-center">
      <Text className={`${textClassName}${loading ? ' opacity-0' : ''}`}>{label}</Text>
      {loading ? (
        <ActivityIndicator size="small" color={indicatorColor} style={{ position: 'absolute' }} />
      ) : null}
    </View>
  );

  // The intro and link options scroll with the friends list or the empty state,
  // so a tall options card never pushes content over itself.
  const header = (
    <>
      <View className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <Text className="text-lg font-semibold text-gray-900 dark:text-white">
          {t('inviteFriendsTitle')}
        </Text>
        <Text className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
          {t('inviteFriendsHint')}
        </Text>
      </View>

      {linkOptions}
    </>
  );

  return (
    <View className="flex-1 bg-white dark:bg-black px-4" style={{ paddingBottom: insets.bottom }}>
      {friends.length > 0 ? (
        <>
          <FlatList
            className="flex-1"
            data={friends}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <>
                {header}
                <View className="flex-row gap-5 mt-6 mb-4 border-b border-gray-300 dark:border-gray-700">
                  <TouchableOpacity onPress={onSelectAll} className="py-3 mb-4">
                    <Text className="text-gray-700 dark:text-gray-200">{t('selectAll')}</Text>
                  </TouchableOpacity>

                  {selected.length > 0 && (
                    <TouchableOpacity onPress={onClearSelection} className="py-3 mb-4">
                      <Text className="text-gray-700 dark:text-gray-200">{t('selectNone')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            }
            renderItem={({ item }) => {
              const isSelected = selected.includes(item.id);

              return (
                <TouchableOpacity
                  onPress={() => onToggle(item.id)}
                  className="flex-row items-center gap-2 mb-3 p-3 rounded-xl bg-gray-100 dark:bg-neutral-900">
                  <ProfileIdentityRow
                    className="flex-1"
                    first_name={item.first_name}
                    last_name={item.last_name}
                    size={34}
                    titleClassName="font-semibold dark:text-white"
                    trailing={
                      isSelected ? (
                        <Ionicons name="checkmark-circle" size={22} color="#22c55e" />
                      ) : null
                    }
                    uri={item.avatar_url}
                  />
                </TouchableOpacity>
              );
            }}
            showsVerticalScrollIndicator={false}
          />

          <TouchableOpacity
            disabled={isAnyActionPending}
            onPress={onSubmit}
            className="bg-black dark:bg-white py-4 rounded-full mt-4">
            {renderButtonContent({
              label: submitLabel,
              loading: isSubmitting,
              indicatorColor: submitIndicatorColor,
              textClassName: 'text-white dark:text-black text-center font-semibold',
            })}
          </TouchableOpacity>

          <TouchableOpacity
            disabled={isAnyActionPending}
            onPress={onShareInviteLink}
            className="mt-3 mb-6 rounded-full border border-gray-300 py-4 dark:border-neutral-700">
            {renderButtonContent({
              label: t('shareInviteLink'),
              loading: isSharing,
              indicatorColor: shareIndicatorColor,
              textClassName: 'text-center font-semibold text-gray-900 dark:text-white',
            })}
          </TouchableOpacity>
        </>
      ) : (
        <>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
            showsVerticalScrollIndicator={false}>
            {header}
            <View className="grow items-center justify-center pt-8">
              <Ionicons name="people-outline" size={32} color="#9ca3af" />
              <Text className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
                {t('noFriendsToInvite')}
              </Text>
              <Text className="mt-2 text-center text-sm leading-6 text-gray-600 dark:text-gray-400">
                {t('noFriendsHint')}
              </Text>

              <TouchableOpacity
                disabled={isAnyActionPending}
                onPress={onAddFriend}
                className="mt-6 rounded-full border border-gray-300 px-6 py-4 dark:border-neutral-700">
                <Text className="font-semibold text-gray-900 dark:text-white">
                  {t('addFriends')}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Kept below the scroll area so both actions stay visible. */}
          <TouchableOpacity
            disabled={isAnyActionPending}
            onPress={onSubmit}
            className="mt-4 rounded-full bg-black py-4 dark:bg-white">
            {renderButtonContent({
              label: submitLabel,
              loading: isSubmitting,
              indicatorColor: submitIndicatorColor,
              textClassName: 'text-center font-semibold text-white dark:text-black',
            })}
          </TouchableOpacity>

          <TouchableOpacity
            disabled={isAnyActionPending}
            onPress={onShareInviteLink}
            className="mt-3 mb-6 rounded-full border border-gray-300 py-4 dark:border-neutral-700">
            {renderButtonContent({
              label: t('shareInviteLink'),
              loading: isSharing,
              indicatorColor: shareIndicatorColor,
              textClassName: 'text-center font-semibold text-gray-900 dark:text-white',
            })}
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
