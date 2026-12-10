import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GroupReportShareCard } from '@/src/components/groupReport/GroupReportShareCard';
import { ReportDayGrid, ReportDayLabels } from '@/src/components/groupReport/ReportDayGrid';
import { ReportLegend } from '@/src/components/groupReport/ReportLegend';
import { ReportParticipationChart } from '@/src/components/groupReport/ReportParticipationChart';
import { getReportPalette } from '@/src/components/groupReport/reportPalette';
import ProfileIdentityRow from '@/src/components/ProfileIdentityRow';
import { ProgressBar } from '@/src/components/ProgressBar';
import { formatLongDate, formatShortDate } from '@/src/lib/dayjs';
import {
  formatAverage,
  formatPercent,
  REPORT_MAX_DAYS,
  sortReportMembers,
  type GroupReport,
  type ReportMemberSort,
} from '@/src/lib/groupReport';
import { shareViewAsImage, SharingUnavailableError } from '@/src/lib/shareViewImage';

const SCREEN_PADDING = 16;
const CARD_PADDING = 16;
const SHARE_CARD_MAX_WIDTH = 390;

export const canShareReportImage = Platform.OS !== 'web';

type Props = {
  report: GroupReport;
  planTitle: string;
  refreshing: boolean;
  onRefresh: () => void;
  previewVisible: boolean;
  onOpenPreview: () => void;
  onClosePreview: () => void;
};

export default function GroupReportScreen({
  report,
  planTitle,
  refreshing,
  onRefresh,
  previewVisible,
  onOpenPreview,
  onClosePreview,
}: Props) {
  const { t, i18n } = useTranslation('plans');
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const palette = getReportPalette(colorScheme);
  const { width: windowWidth } = useWindowDimensions();
  const [sort, setSort] = useState<ReportMemberSort>('progress');

  const contentWidth = windowWidth - SCREEN_PADDING * 2;
  // Cards have a 1px border on each side.
  const cardInnerWidth = contentWidth - CARD_PADDING * 2 - 2;
  const mutedText = colorScheme === 'dark' ? '#a3a3a3' : '#6B7280';

  const members = useMemo(() => sortReportMembers(report.members, sort), [report.members, sort]);
  const notStarted = report.currentDay === 0;
  const hasUpcoming = report.days.some((day) => day.isUpcoming);
  const dateRange = `${formatShortDate(report.windowStartDate, i18n.language)} – ${formatLongDate(
    report.windowEndDate,
    i18n.language,
  )}`;
  const status = notStarted
    ? t('reportStartsOn', { date: formatLongDate(report.startDate, i18n.language) })
    : t('reportDayOfTotal', { day: report.currentDay, total: report.totalDays });

  return (
    <>
      <ScrollView
        className="flex-1 bg-white dark:bg-black"
        contentContainerStyle={{
          paddingHorizontal: SCREEN_PADDING,
          paddingTop: 16,
          paddingBottom: insets.bottom + 24,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563eb" />
        }>
        <Text className="text-2xl font-bold text-gray-900 dark:text-white">{planTitle}</Text>
        <Text className="mt-1 text-base text-gray-600 dark:text-neutral-300">{dateRange}</Text>
        <Text className="mt-1 text-sm text-gray-600 dark:text-neutral-400">{status}</Text>
        <ProgressBar
          percentage={report.totalDays > 0 ? (report.currentDay / report.totalDays) * 100 : 0}
        />
        {report.totalDays > REPORT_MAX_DAYS && (
          <Text className="mt-2 text-xs text-gray-500 dark:text-neutral-400">
            {t('reportWindowNote', { days: report.windowLength })}
          </Text>
        )}

        {notStarted ? (
          <View className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-neutral-800">
            <Text className="text-sm text-gray-600 dark:text-neutral-300">
              {t('reportNotStarted')}
            </Text>
          </View>
        ) : (
          <>
            <View className="mt-5 rounded-2xl border border-gray-200 p-4 dark:border-neutral-800">
              <Text className="text-sm text-gray-600 dark:text-neutral-300">
                {t('reportGroupConsistency')}
              </Text>
              <Text className="mt-1 text-5xl font-bold text-gray-900 dark:text-white">
                {formatPercent(report.consistency)}
              </Text>
              <View className="mt-3 flex-row">
                <ScreenStat
                  value={`${report.activeMembers}/${report.members.length}`}
                  label={t('reportActiveMembers')}
                />
                <ScreenStat
                  value={`${formatAverage(report.averageCompleted)}/${report.elapsedDays}`}
                  label={t('reportAverageDaysCompleted')}
                />
              </View>
            </View>

            <View className="mt-4 rounded-2xl border border-gray-200 p-4 dark:border-neutral-800">
              <Text className="mb-3 text-base font-semibold text-gray-900 dark:text-white">
                {t('reportDailyParticipation')}
              </Text>
              <ReportParticipationChart
                days={report.days}
                width={cardInnerWidth}
                palette={palette}
              />
            </View>
          </>
        )}

        <View className="mb-3 mt-6 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-gray-900 dark:text-white">
            {t('reportMemberProgress')}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={
              sort === 'progress' ? t('reportSortByName') : t('reportSortByProgress')
            }
            className="flex-row items-center gap-1 rounded-full px-2 py-1"
            onPress={() => setSort((current) => (current === 'progress' ? 'name' : 'progress'))}>
            <Ionicons name="swap-vertical" size={16} color={mutedText} />
            <Text className="text-sm text-gray-600 dark:text-neutral-300">
              {sort === 'progress' ? t('reportSortedByProgress') : t('reportSortedByName')}
            </Text>
          </TouchableOpacity>
        </View>

        {members.length === 0 ? (
          <Text className="text-sm text-gray-600 dark:text-neutral-300">
            {t('reportNoMembers')}
          </Text>
        ) : (
          <>
            <View className="mb-2">
              <ReportDayLabels days={report.days} width={contentWidth} color={mutedText} />
            </View>

            {members.map((member, index) => (
              <View
                key={member.member.id}
                className={`py-3 ${
                  index < members.length - 1
                    ? 'border-b border-gray-200 dark:border-neutral-800'
                    : ''
                }`}>
                <ProfileIdentityRow
                  className="mb-3"
                  first_name={member.member.profiles.first_name}
                  last_name={member.member.profiles.last_name}
                  uri={member.member.profiles.avatar_url}
                  userId={member.member.user_id}
                  size={36}
                  subtitle={t('completedDays', {
                    completed: member.completedCount,
                    total: report.elapsedDays,
                  })}
                  subtitleClassName="mt-0.5 text-xs text-gray-600 dark:text-neutral-300"
                  trailing={
                    <View className="flex-row items-center gap-1">
                      <Text className="text-base font-semibold text-gray-900 dark:text-white">
                        {formatPercent(member.rate)}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={mutedText} />
                    </View>
                  }
                />
                <ReportDayGrid days={member.days} width={contentWidth} palette={palette} />
              </View>
            ))}

            <View className="mt-4">
              <ReportLegend palette={palette} textColor={mutedText} showUpcoming={hasUpcoming} />
            </View>
          </>
        )}

        {canShareReportImage && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={onOpenPreview}
            className="mt-8 flex-row items-center justify-center gap-2 rounded-full bg-black py-4 dark:bg-white">
            <Ionicons
              name="share-outline"
              size={18}
              color={colorScheme === 'dark' ? '#000' : '#fff'}
            />
            <Text className="text-center font-semibold text-white dark:text-black">
              {t('reportShare')}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {canShareReportImage && (
        <ShareReportPreview
          visible={previewVisible}
          onClose={onClosePreview}
          report={report}
          planTitle={planTitle}
          dateRange={dateRange}
        />
      )}
    </>
  );
}

function ScreenStat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1">
      <Text className="text-2xl font-semibold text-gray-900 dark:text-white">{value}</Text>
      <Text className="mt-1 text-sm text-gray-600 dark:text-neutral-300">{label}</Text>
    </View>
  );
}

type PreviewProps = {
  visible: boolean;
  onClose: () => void;
  report: GroupReport;
  planTitle: string;
  dateRange: string;
};

/** Shows the exported image before it is shared, then hands it to the system share sheet. */
function ShareReportPreview({ visible, onClose, report, planTitle, dateRange }: PreviewProps) {
  const { t } = useTranslation('plans');
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const buttonContentColor = colorScheme === 'dark' ? '#000' : '#fff';
  const { width: windowWidth } = useWindowDimensions();
  const cardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const cardWidth = Math.min(SHARE_CARD_MAX_WIDTH, windowWidth - 32);
  // The image always lists members by progress, whatever order the screen is showing.
  const members = useMemo(() => sortReportMembers(report.members, 'progress'), [report.members]);

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);

    try {
      await shareViewAsImage(cardRef, { dialogTitle: t('reportShare') });
    } catch (error) {
      console.error('Error sharing group report:', error);
      Alert.alert(
        error instanceof SharingUnavailableError
          ? t('reportSharingUnavailable')
          : t('reportShareError'),
        error instanceof SharingUnavailableError ? undefined : t('pleaseTryAgain'),
      );
    } finally {
      setSharing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}>
      <View
        className="flex-1 bg-neutral-100 dark:bg-neutral-950"
        style={{ paddingTop: insets.top }}>
        <View className="flex-row items-center justify-between px-4 py-3">
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('cancel')}
            className="h-10 w-10 items-center justify-center"
            onPress={onClose}>
            <Ionicons name="close" size={24} color="#6B7280" />
          </TouchableOpacity>
          <Text className="text-base font-semibold text-gray-900 dark:text-white">
            {t('reportPreview')}
          </Text>
          <View className="h-10 w-10" />
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ alignItems: 'center', paddingVertical: 16 }}>
          <GroupReportShareCard
            ref={cardRef}
            report={report}
            members={members}
            planTitle={planTitle}
            dateRange={dateRange}
            width={cardWidth}
          />
        </ScrollView>

        <View className="px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={sharing}
            onPress={handleShare}
            className={`flex-row items-center justify-center gap-2 rounded-full bg-black py-4 dark:bg-white ${
              sharing ? 'opacity-60' : ''
            }`}>
            {sharing ? (
              <ActivityIndicator size="small" color={buttonContentColor} />
            ) : (
              <Ionicons name="share-outline" size={18} color={buttonContentColor} />
            )}
            <Text className="text-center font-semibold text-white dark:text-black">
              {t('reportShareImage')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
