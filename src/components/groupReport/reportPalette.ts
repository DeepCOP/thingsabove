export type ReportPalette = {
  completed: string;
  empty: string;
  upcomingBorder: string;
  gridLine: string;
  axisText: string;
};

export const REPORT_LIGHT_PALETTE: ReportPalette = {
  completed: '#479C77',
  empty: '#E5E7EB',
  upcomingBorder: '#D1D5DB',
  gridLine: '#E5E7EB',
  axisText: '#6B7280',
};

export const REPORT_DARK_PALETTE: ReportPalette = {
  completed: '#479C77',
  empty: '#262626',
  upcomingBorder: '#404040',
  gridLine: '#262626',
  axisText: '#a3a3a3',
};

export const getReportPalette = (colorScheme: string | null | undefined) =>
  colorScheme === 'dark' ? REPORT_DARK_PALETTE : REPORT_LIGHT_PALETTE;
