import { Text, View } from 'react-native';

import {
  getDayColumnWidth,
  shouldLabelDay,
  type ReportDailyParticipation,
} from '@/src/lib/groupReport';
import type { ReportPalette } from './reportPalette';

const AXIS_WIDTH = 34;
const PLOT_HEIGHT = 84;
const AXIS_TICKS = [1, 0.5, 0];
const LABEL_WIDTH = 28;

type Props = {
  days: ReportDailyParticipation[];
  width: number;
  palette: ReportPalette;
};

/** Bar chart of the share of members that completed each report day. */
export function ReportParticipationChart({ days, width, palette }: Props) {
  const plotWidth = Math.max(width - AXIS_WIDTH, 0);
  const cellWidth = getDayColumnWidth(plotWidth, days.length);
  const barWidth = Math.max(Math.min(cellWidth * 0.62, 28), 2);

  return (
    <View style={{ width }}>
      <View style={{ flexDirection: 'row', height: PLOT_HEIGHT }}>
        <View style={{ width: AXIS_WIDTH, height: PLOT_HEIGHT }}>
          {AXIS_TICKS.map((tick) => (
            <Text
              key={tick}
              style={{
                position: 'absolute',
                top: (1 - tick) * PLOT_HEIGHT - 7,
                right: 6,
                fontSize: 10,
                lineHeight: 14,
                color: palette.axisText,
              }}>
              {`${tick * 100}%`}
            </Text>
          ))}
        </View>

        <View style={{ width: plotWidth, height: PLOT_HEIGHT }}>
          {AXIS_TICKS.map((tick) => (
            <View
              key={tick}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: (1 - tick) * PLOT_HEIGHT,
                height: 1,
                backgroundColor: palette.gridLine,
              }}
            />
          ))}

          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: PLOT_HEIGHT }}>
            {days.map((day) => (
              <View key={day.dayNumber} style={{ width: cellWidth, alignItems: 'center' }}>
                {!day.isUpcoming && day.rate > 0 && (
                  <View
                    style={{
                      width: barWidth,
                      height: Math.max(day.rate * PLOT_HEIGHT, 2),
                      backgroundColor: palette.completed,
                      borderTopLeftRadius: 3,
                      borderTopRightRadius: 3,
                    }}
                  />
                )}
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={{ marginLeft: AXIS_WIDTH, marginTop: 6, height: 14 }}>
        {days.map((day, index) =>
          shouldLabelDay(index, days.length, day.dayNumber) ? (
            <Text
              key={day.dayNumber}
              numberOfLines={1}
              style={{
                position: 'absolute',
                left: index * cellWidth + cellWidth / 2 - LABEL_WIDTH / 2,
                width: LABEL_WIDTH,
                textAlign: 'center',
                fontSize: 10,
                lineHeight: 14,
                color: palette.axisText,
              }}>
              {day.dayNumber}
            </Text>
          ) : null,
        )}
      </View>
    </View>
  );
}
