import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import dayjs, { formatLongDate } from '@/src/lib/dayjs';
import {
  formatAverage,
  formatPercent,
  type GroupReport,
  type ReportMember,
} from '@/src/lib/groupReport';
import { ReportDayGrid } from './ReportDayGrid';
import { ReportLegend } from './ReportLegend';
import { ReportParticipationChart } from './ReportParticipationChart';
import { REPORT_LIGHT_PALETTE } from './reportPalette';

const CARD_PADDING = 22;
const BRAND_GREEN = '#2F6F55';
const TEXT = '#111827';
const MUTED = '#4B5563';
const DIVIDER = '#E5E7EB';

type Props = {
  report: GroupReport;
  members: ReportMember[];
  planTitle: string;
  dateRange: string;
  width: number;
};

/**
 * The report as it is exported to an image. It always renders in light colors so the shared
 * picture looks the same whatever theme the owner uses.
 */
export const GroupReportShareCard = forwardRef<View, Props>(function GroupReportShareCard(
  { report, members, planTitle, dateRange, width },
  ref,
) {
  const { t, i18n } = useTranslation('plans');
  const innerWidth = width - CARD_PADDING * 2;
  const palette = REPORT_LIGHT_PALETTE;
  const hasUpcoming = report.days.some((day) => day.isUpcoming);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width,
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        paddingHorizontal: CARD_PADDING,
        paddingVertical: 24,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="book-outline" size={20} color={BRAND_GREEN} />
        <Text style={{ marginLeft: 8, fontSize: 19, fontWeight: '600', color: BRAND_GREEN }}>
          Things Above
        </Text>
      </View>

      <Divider />

      <Text style={{ textAlign: 'center', fontSize: 22, fontWeight: '700', color: TEXT }}>
        {t('reportTitle')}
      </Text>
      <Text
        style={{
          marginTop: 6,
          textAlign: 'center',
          fontSize: 17,
          fontWeight: '600',
          color: BRAND_GREEN,
        }}>
        {planTitle}
      </Text>
      <Text style={{ marginTop: 6, textAlign: 'center', fontSize: 14, color: MUTED }}>
        {dateRange}
      </Text>

      <View
        style={{
          marginTop: 18,
          borderRadius: 16,
          backgroundColor: '#EEF6F1',
          paddingVertical: 18,
          paddingHorizontal: 12,
          alignItems: 'center',
        }}>
        <Text style={{ fontSize: 52, fontWeight: '600', color: BRAND_GREEN, lineHeight: 60 }}>
          {formatPercent(report.consistency)}
        </Text>
        <Text style={{ fontSize: 14, color: MUTED }}>{t('reportGroupConsistency')}</Text>

        <View style={{ flexDirection: 'row', marginTop: 16, alignSelf: 'stretch' }}>
          <ShareStat
            value={`${report.activeMembers}/${report.members.length}`}
            label={t('reportActiveMembers')}
          />
          <ShareStat
            value={`${report.totalCompleted}/${report.totalPossible}`}
            label={t('reportDevotionalDays')}
          />
          <ShareStat value={formatAverage(report.averageCompleted)} label={t('reportAvgDays')} />
        </View>
      </View>

      <Text
        style={{ marginTop: 22, marginBottom: 12, fontSize: 16, fontWeight: '600', color: TEXT }}>
        {t('reportDailyGroupParticipation')}
      </Text>
      <ReportParticipationChart days={report.days} width={innerWidth} palette={palette} />

      <Divider />

      <Text style={{ marginBottom: 12, fontSize: 16, fontWeight: '600', color: TEXT }}>
        {t('reportMemberProgress')}
      </Text>

      {members.map((member) => (
        <View key={member.member.id} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Text
              numberOfLines={1}
              style={{ flex: 1, fontSize: 14, fontWeight: '600', color: TEXT }}>
              {member.name || t('unknownUser', { ns: 'community' })}
            </Text>
            <Text style={{ fontSize: 13, color: MUTED }}>
              {t('reportDaysShort', {
                completed: member.completedCount,
                total: report.elapsedDays,
              })}
            </Text>
            <Text
              style={{
                width: 46,
                textAlign: 'right',
                fontSize: 14,
                fontWeight: '700',
                color: TEXT,
              }}>
              {formatPercent(member.rate)}
            </Text>
          </View>
          <ReportDayGrid days={member.days} width={innerWidth} palette={palette} />
        </View>
      ))}

      <View style={{ marginTop: 4 }}>
        <ReportLegend palette={palette} textColor={MUTED} showUpcoming={hasUpcoming} />
      </View>

      <Divider />

      <Text
        style={{
          textAlign: 'center',
          fontSize: 14,
          fontStyle: 'italic',
          color: BRAND_GREEN,
        }}>
        {t('reportVerse')}
      </Text>
      <Text style={{ marginTop: 4, textAlign: 'center', fontSize: 13, color: MUTED }}>
        {t('reportVerseReference')}
      </Text>
      <Text style={{ marginTop: 6, textAlign: 'center', fontSize: 12, color: MUTED }}>
        {t('reportGeneratedBy', { date: formatLongDate(dayjs(), i18n.language) })}
      </Text>
    </View>
  );
});

function Divider() {
  return <View style={{ height: 1, backgroundColor: DIVIDER, marginVertical: 18 }} />;
}

function ShareStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
      <Text style={{ fontSize: 17, fontWeight: '700', color: TEXT }}>{value}</Text>
      <Text style={{ marginTop: 4, textAlign: 'center', fontSize: 12, color: MUTED }}>{label}</Text>
    </View>
  );
}
