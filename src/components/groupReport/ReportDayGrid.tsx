import { Text, View } from 'react-native';

import {
  getDayGridMetrics,
  shouldLabelDay,
  type ReportDay,
  type ReportMemberDay,
} from '@/src/lib/groupReport';
import type { ReportPalette } from './reportPalette';

const LABEL_WIDTH = 28;

type GridProps = {
  days: ReportMemberDay[];
  width: number;
  palette: ReportPalette;
};

/** One square per report day, in a single row that spans `width`. */
export function ReportDayGrid({ days, width, palette }: GridProps) {
  const { gap, squareSize, radius } = getDayGridMetrics(width, days.length);

  return (
    <View style={{ flexDirection: 'row', width }}>
      {days.map((day, index) => (
        <View
          key={day.dayNumber}
          style={{
            width: squareSize,
            height: squareSize,
            marginRight: index < days.length - 1 ? gap : 0,
            borderRadius: radius,
            backgroundColor: day.completed
              ? palette.completed
              : day.isUpcoming
                ? 'transparent'
                : palette.empty,
            borderWidth: day.isUpcoming && !day.completed ? 1 : 0,
            borderColor: palette.upcomingBorder,
          }}
        />
      ))}
    </View>
  );
}

type LabelsProps = {
  days: ReportDay[];
  width: number;
  color: string;
};

/** Day numbers centered over the squares of a ReportDayGrid of the same width. */
export function ReportDayLabels({ days, width, color }: LabelsProps) {
  const { step, squareSize } = getDayGridMetrics(width, days.length);

  return (
    <View style={{ width, height: 16 }}>
      {days.map((day, index) =>
        shouldLabelDay(index, days.length, day.dayNumber) ? (
          <Text
            key={day.dayNumber}
            numberOfLines={1}
            style={{
              position: 'absolute',
              left: index * step + squareSize / 2 - LABEL_WIDTH / 2,
              width: LABEL_WIDTH,
              textAlign: 'center',
              fontSize: 11,
              lineHeight: 16,
              color,
            }}>
            {day.dayNumber}
          </Text>
        ) : null,
      )}
    </View>
  );
}
