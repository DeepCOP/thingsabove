import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/src/components/LoadingSpinner';
import ProfileIdentityRow from '@/src/components/ProfileIdentityRow';
import PrayerEmptyState from '@/src/components/prayer/PrayerEmptyState';
import ReactionBar from '@/src/components/ReactionBar';
import {
  useAddPrayerRequestEncouragement,
  usePrayerRequest,
  usePrayerRequestEncouragements,
  useSetPrayerRequestAnswered,
  useTogglePrayerRequestReaction,
  useTogglePrayerRequestSupport,
} from '@/src/hooks/usePrayer';
import { PRAYER_REACTION_EMOJIS } from '@/src/lib/reactions';
import { formatRelativeTime } from '@/src/lib/relativeTime';
import { getAvatarNameParts, getDisplayName } from '@/src/utils';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  requestId: string;
};

export default function PrayerRequestDetailScreen({ requestId }: Props) {
  const { t } = useTranslation('community');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const detailQuery = usePrayerRequest(requestId);
  const encouragementsQuery = usePrayerRequestEncouragements(requestId);
  const togglePrayerMutation = useTogglePrayerRequestSupport();
  const toggleReactionMutation = useTogglePrayerRequestReaction();
  const addEncouragementMutation = useAddPrayerRequestEncouragement();
  const markAnsweredMutation = useSetPrayerRequestAnswered();
  const [encouragementText, setEncouragementText] = useState('');
  const [testimonyText, setTestimonyText] = useState('');

  const request = detailQuery.data;
  const loadedRequestId = request?.id;
  const loadedTestimony = request?.testimony;

  useEffect(() => {
    if (!loadedRequestId) {
      return;
    }

    setTestimonyText(loadedTestimony ?? '');
  }, [loadedRequestId, loadedTestimony]);

  const handleSubmitEncouragement = () => {
    if (!encouragementText.trim()) {
      return;
    }

    addEncouragementMutation.mutate(
      {
        requestId,
        content: encouragementText.trim(),
      },
      {
        onSuccess: () => setEncouragementText(''),
        onError: (error) => {
          console.error(t('encouragementError'), error);
          Alert.alert(t('encouragementError'), t('pleaseTryAgain'));
        },
      },
    );
  };

  const handleSetAnswered = (isAnswered: boolean) => {
    if (!request) {
      return;
    }

    const testimony = testimonyText.trim();

    if (testimony.length > 1000) {
      Alert.alert(t('testimonyTooLong'), t('testimonyLimit'));
      return;
    }

    markAnsweredMutation.mutate(
      {
        requestId: request.id,
        isAnswered,
        testimony: isAnswered ? testimony : undefined,
      },
      {
        onError: (error) => {
          console.error(t('updatePrayerError'), error);
          Alert.alert(t('updatePrayerError'), t('pleaseTryAgain'));
        },
      },
    );
  };

  if (detailQuery.isLoading) {
    return <LoadingSpinner ViewStyles={{ flex: 1 }} />;
  }

  if (!request) {
    return (
      <View className="flex-1 bg-white px-4 pt-6 dark:bg-black">
        <PrayerEmptyState
          icon="document-text-outline"
          title={t('prayerNotFound')}
          description={t('prayerNotFoundDescription')}
          ctaLabel={t('backToPrayerBoard')}
          onCta={() =>
            router.replace({
              pathname: '/app/(tabs)/CommunityTab',
              params: { section: 'prayer-board' },
            })
          }
        />
      </View>
    );
  }

  const displayName = getDisplayName({
    firstName: request.author_first_name,
    lastName: request.author_last_name,
    fallbackLabel: t('member'),
  });
  const avatarName = getAvatarNameParts({
    firstName: request.author_first_name,
    lastName: request.author_last_name,
    fallbackLabel: t('member'),
  });
  const scopeLabel =
    request.scope === 'church'
      ? request.church_name || t('myChurch')
      : request.church_name || t('public');

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-white dark:bg-black"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: insets.bottom + 24,
        }}>
        <View className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <ProfileIdentityRow
            border={false}
            className="items-start"
            first_name={avatarName.firstName}
            last_name={avatarName.lastName}
            name={displayName}
            size={48}
            subtitle={formatRelativeTime(request.created_at)}
            subtitleClassName="text-xs text-gray-500 dark:text-gray-400"
            titleAside={
              <>
                <View className="rounded-full bg-gray-100 px-2 py-1 dark:bg-neutral-900">
                  <Text className="text-xs text-gray-600 dark:text-gray-400">{scopeLabel}</Text>
                </View>

                {request.is_urgent ? (
                  <View className="rounded-full bg-red-50 px-2 py-1 dark:bg-red-950/40">
                    <Text className="text-xs text-red-700 dark:text-red-300">{t('urgent')}</Text>
                  </View>
                ) : null}

                {request.is_answered ? (
                  <View className="rounded-full bg-emerald-50 px-2 py-1 dark:bg-emerald-950/40">
                    <Text className="text-xs text-emerald-700 dark:text-emerald-300">
                      {t('answered')}
                    </Text>
                  </View>
                ) : null}
              </>
            }
            titleClassName="font-semibold text-gray-900 dark:text-white"
            titleRowClassName="flex-row flex-wrap items-center gap-2"
            uri={request.author_avatar_url}
            userId={request.user_id}
          />

          <Text className="mt-5 text-base leading-7 text-gray-800 dark:text-gray-200">
            {request.content}
          </Text>

          {request.is_answered && request.testimony ? (
            <View className="mt-5 rounded-3xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
              <Text className="text-sm font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                {t('testimony')}
              </Text>
              <Text className="mt-2 text-base leading-7 text-emerald-950 dark:text-emerald-100">
                {request.testimony}
              </Text>
            </View>
          ) : null}

          <View className="mt-4 self-start rounded-full bg-blue-50 px-2 py-1 dark:bg-blue-950/40">
            <Text className="text-xs text-blue-700 dark:text-blue-300">
              {t(`prayerCategory${request.category}`, { defaultValue: request.category })}
            </Text>
          </View>

          <View className="mt-6 flex-row items-center gap-5">
            <TouchableOpacity
              className="flex-row items-center gap-2"
              onPress={() => togglePrayerMutation.mutate(request.id)}>
              <Text className="text-base" style={{ opacity: request.viewer_has_prayed ? 1 : 0.55 }}>
                🙏
              </Text>
              <Text className="text-sm text-gray-600 dark:text-gray-400">
                {t(request.viewer_has_prayed ? 'prayingCount' : 'prayCount', {
                  count: request.prayer_count,
                })}
              </Text>
            </TouchableOpacity>

            <View className="flex-row items-center gap-2">
              <Ionicons name="chatbubble-outline" size={18} color="#6b7280" />
              <Text className="text-sm text-gray-600 dark:text-gray-400">
                {t('encourageCount', { count: request.encouragement_count })}
              </Text>
            </View>
          </View>

          <ReactionBar
            className="mt-4"
            reactions={request.reactions}
            emojis={PRAYER_REACTION_EMOJIS}
            onToggle={(emoji) => toggleReactionMutation.mutate({ requestId: request.id, emoji })}
          />
        </View>

        {request.viewer_is_owner ? (
          <View className="mt-4 rounded-3xl border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <Text className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {t('ownerActions')}
            </Text>

            <View className="mt-4 gap-3">
              <TextInput
                multiline
                placeholder={t('testimonyPlaceholder')}
                placeholderTextColor="#9ca3af"
                maxLength={1000}
                value={testimonyText}
                onChangeText={setTestimonyText}
                className="min-h-28 rounded-3xl border border-gray-200 p-4 text-base text-gray-900 dark:border-neutral-700 dark:text-white"
                textAlignVertical="top"
              />

              <Text className="text-right text-xs text-gray-500 dark:text-gray-400">
                {testimonyText.trim().length}/1000
              </Text>

              <TouchableOpacity
                className="rounded-full bg-black py-4 dark:bg-white"
                disabled={markAnsweredMutation.isPending}
                onPress={() => handleSetAnswered(true)}>
                <Text className="text-center font-semibold text-white dark:text-black">
                  {markAnsweredMutation.isPending
                    ? t('saving')
                    : request.is_answered
                      ? t('saveTestimony')
                      : testimonyText.trim()
                        ? t('markAnsweredShare')
                        : t('markAnswered')}
                </Text>
              </TouchableOpacity>

              {request.is_answered ? (
                <TouchableOpacity
                  className="rounded-full border border-gray-300 py-4 dark:border-neutral-700"
                  disabled={markAnsweredMutation.isPending}
                  onPress={() => handleSetAnswered(false)}>
                  <Text className="text-center font-semibold text-gray-900 dark:text-white">
                    {t('markUnanswered')}
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                className="rounded-full border border-gray-300 py-4 dark:border-neutral-700"
                onPress={() =>
                  router.push({
                    pathname: '/app/prayer/new',
                    params: { requestId: request.id },
                  })
                }>
                <Text className="text-center font-semibold text-gray-900 dark:text-white">
                  {t('editRequest')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {request.allow_comments ? (
          <View className="mt-4 rounded-3xl border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <Text className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {t('sendEncouragement')}
            </Text>

            <TextInput
              multiline
              placeholder={t('encouragementPlaceholder')}
              placeholderTextColor="#9ca3af"
              maxLength={300}
              value={encouragementText}
              onChangeText={setEncouragementText}
              className="mt-3 min-h-24 rounded-3xl border border-gray-200 p-4 text-base text-gray-900 dark:border-neutral-700 dark:text-white"
              textAlignVertical="top"
            />

            <TouchableOpacity
              className={`mt-4 rounded-full py-4 ${
                encouragementText.trim()
                  ? 'bg-black dark:bg-white'
                  : 'bg-gray-300 dark:bg-neutral-700'
              }`}
              disabled={!encouragementText.trim() || addEncouragementMutation.isPending}
              onPress={handleSubmitEncouragement}>
              <Text
                className={`text-center font-semibold ${
                  encouragementText.trim()
                    ? 'text-white dark:text-black'
                    : 'text-gray-500 dark:text-gray-300'
                }`}>
                {addEncouragementMutation.isPending ? t('posting') : t('postEncouragement')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className="mt-4 rounded-3xl border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <Text className="text-base font-semibold text-gray-900 dark:text-white">
              {t('repliesDisabled')}
            </Text>
            <Text className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
              {t('repliesDisabledDescription')}
            </Text>
          </View>
        )}

        <View className="mt-4 rounded-3xl border border-gray-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold text-gray-900 dark:text-white">
              {t('encouragements')}
            </Text>
            <Text className="text-sm text-gray-500 dark:text-gray-400">
              {request.encouragement_count}
            </Text>
          </View>

          {encouragementsQuery.isLoading ? (
            <View className="py-6">
              <LoadingSpinner />
            </View>
          ) : encouragementsQuery.data && encouragementsQuery.data.length > 0 ? (
            <View className="mt-4 gap-4">
              {encouragementsQuery.data.map((item) => {
                const authorName = getDisplayName({
                  firstName: item.author?.first_name,
                  lastName: item.author?.last_name,
                  fallbackLabel: t('member'),
                });
                const authorAvatarName = getAvatarNameParts({
                  firstName: item.author?.first_name,
                  lastName: item.author?.last_name,
                  fallbackLabel: t('member'),
                });

                return (
                  <View key={item.id} className="rounded-3xl bg-gray-50 p-4 dark:bg-neutral-900">
                    <ProfileIdentityRow
                      border={false}
                      className="items-start"
                      first_name={authorAvatarName.firstName}
                      last_name={authorAvatarName.lastName}
                      name={authorName}
                      size={38}
                      titleAside={
                        <Text className="text-xs text-gray-500 dark:text-gray-400">
                          {formatRelativeTime(item.created_at)}
                        </Text>
                      }
                      titleClassName="font-medium text-gray-900 dark:text-white"
                      titleRowClassName="flex-row items-center justify-between gap-3"
                      uri={item.author?.avatar_url}
                      userId={item.author?.id}>
                      <Text className="mt-2 text-sm leading-6 text-gray-700 dark:text-gray-300">
                        {item.content}
                      </Text>
                    </ProfileIdentityRow>
                  </View>
                );
              })}
            </View>
          ) : (
            <View className="mt-4 rounded-3xl bg-gray-50 p-5 dark:bg-neutral-900">
              <Text className="text-center text-sm leading-6 text-gray-600 dark:text-gray-400">
                {t('noEncouragements')}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
