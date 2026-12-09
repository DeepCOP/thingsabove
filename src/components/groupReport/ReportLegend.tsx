import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { ReportPalette } from './reportPalette';

type Props = {
  palette: ReportPalette;
  textColor: string;
  showUpcoming: boolean;
};

export function ReportLegend({ palette, textColor, showUpcoming }: Props) {
  const { t } = useTranslation('plans');
  const items = [
    { key: 'completed', label: t('reportLegendCompleted'), fill: palette.completed },
    { key: 'missed', label: t('reportLegendNotRecorded'), fill: palette.empty },
    ...(showUpcoming
      ? [{ key: 'upcoming', label: t('reportLegendUpcoming'), fill: 'transparent' }]
      : []),
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        columnGap: 20,
        rowGap: 6,
      }}>
      {items.map((item) => (
        <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: item.fill,
              borderWidth: item.key === 'upcoming' ? 1 : 0,
              borderColor: palette.upcomingBorder,
              marginRight: 6,
            }}
          />
          <Text style={{ fontSize: 13, color: textColor }}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}
