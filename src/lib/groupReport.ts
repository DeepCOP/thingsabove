import dayjs, { type Dayjs } from '@/src/lib/dayjs';
import type { PlanGroupMember, PlanProgress } from '@/src/types/types';

/** Longest span (in days) a group report covers. */
export const REPORT_MAX_DAYS = 30;
/** Fewest columns a day grid is divided into, so a cell is never wider than 1/7 of the row. */
export const REPORT_MIN_GRID_COLUMNS = 7;

export type ReportDay = {
  dayNumber: number;
  date: Dayjs;
  /** The day has not been reached yet, so it is not counted in any stats. */
  isUpcoming: boolean;
};

export type ReportDailyParticipation = ReportDay & {
  completedCount: number;
  /** Share of members that completed the day, 0–1. */
  rate: number;
};

export type ReportMemberDay = ReportDay & { completed: boolean };

export type ReportMember = {
  member: PlanGroupMember;
  name: string;
  /** Completed days among the elapsed days of the report window. */
  completedCount: number;
  /** completedCount / elapsedDays, 0–1. */
  rate: number;
  days: ReportMemberDay[];
};

export type GroupReport = {
  totalDays: number;
  /** Plan day the group is on today, clamped to 0…totalDays (0 = not started yet). */
  currentDay: number;
  isFinished: boolean;
  startDate: Dayjs;
  /** First and last plan day numbers covered by the report window. */
  windowStartDay: number;
  windowEndDay: number;
  windowStartDate: Dayjs;
  windowEndDate: Dayjs;
  /** Number of days the window covers (≤ REPORT_MAX_DAYS). */
  windowLength: number;
  /** Days in the window that have already been reached, the denominator for every rate. */
  elapsedDays: number;
  days: ReportDailyParticipation[];
  members: ReportMember[];
  activeMembers: number;
  totalCompleted: number;
  totalPossible: number;
  /** totalCompleted / totalPossible, 0–1. */
  consistency: number;
  averageCompleted: number;
};

export const getMemberDisplayName = (member: PlanGroupMember) =>
  [member.profiles?.first_name, member.profiles?.last_name].filter(Boolean).join(' ').trim();

/** Normalizes a group start date (date or timestamp string) to the local start of that day. */
export const parseReportStartDate = (startDate: string) =>
  dayjs(startDate.slice(0, 10)).startOf('day');

export function buildGroupReport({
  members,
  progresses,
  startDate,
  totalDays,
  today = dayjs(),
}: {
  members: PlanGroupMember[];
  progresses: PlanProgress[];
  startDate: string;
  totalDays: number;
  today?: Dayjs;
}): GroupReport {
  const safeTotalDays = Math.max(0, Math.floor(totalDays));
  const start = parseReportStartDate(startDate);
  const dayOffset = today.startOf('day').diff(start, 'day');
  const currentDay = Math.min(Math.max(dayOffset + 1, 0), safeTotalDays);
  const isFinished = safeTotalDays > 0 && dayOffset + 1 > safeTotalDays;

  const windowLength = Math.min(safeTotalDays, REPORT_MAX_DAYS);
  // The window ends on the current day once the plan has run longer than the window,
  // otherwise it covers the first `windowLength` days.
  const windowEndDay = Math.max(windowLength, currentDay);
  const windowStartDay = Math.max(windowEndDay - windowLength + 1, 1);
  const elapsedDays = Math.max(0, Math.min(currentDay - windowStartDay + 1, windowLength));

  const windowDays: ReportDay[] = Array.from({ length: windowLength }, (_, index) => {
    const dayNumber = windowStartDay + index;
    return {
      dayNumber,
      date: start.add(dayNumber - 1, 'day'),
      isUpcoming: dayNumber > currentDay,
    };
  });

  const completedByUser = new Map<string, Set<number>>();
  for (const progress of progresses) {
    if (!progress.user_id) continue;
    const existing = completedByUser.get(progress.user_id) ?? new Set<number>();
    for (const day of progress.completed_days ?? []) existing.add(day);
    completedByUser.set(progress.user_id, existing);
  }

  const reportMembers: ReportMember[] = members.map((member) => {
    const completed = completedByUser.get(member.user_id) ?? new Set<number>();
    const days = windowDays.map((day) => ({ ...day, completed: completed.has(day.dayNumber) }));
    const completedCount = days.filter((day) => day.completed && !day.isUpcoming).length;

    return {
      member,
      name: getMemberDisplayName(member),
      completedCount,
      rate: elapsedDays > 0 ? completedCount / elapsedDays : 0,
      days,
    };
  });

  const days: ReportDailyParticipation[] = windowDays.map((day, index) => {
    const completedCount = day.isUpcoming
      ? 0
      : reportMembers.filter((member) => member.days[index].completed).length;

    return {
      ...day,
      completedCount,
      rate: reportMembers.length > 0 ? completedCount / reportMembers.length : 0,
    };
  });

  const totalCompleted = reportMembers.reduce((sum, member) => sum + member.completedCount, 0);
  const totalPossible = reportMembers.length * elapsedDays;

  return {
    totalDays: safeTotalDays,
    currentDay,
    isFinished,
    startDate: start,
    windowStartDay,
    windowEndDay,
    windowStartDate: start.add(windowStartDay - 1, 'day'),
    windowEndDate: start.add(windowEndDay - 1, 'day'),
    windowLength,
    elapsedDays,
    days,
    members: reportMembers,
    activeMembers: reportMembers.filter((member) => member.completedCount > 0).length,
    totalCompleted,
    totalPossible,
    consistency: totalPossible > 0 ? totalCompleted / totalPossible : 0,
    averageCompleted: reportMembers.length > 0 ? totalCompleted / reportMembers.length : 0,
  };
}

export type ReportMemberSort = 'progress' | 'name';

export function sortReportMembers(members: ReportMember[], sort: ReportMemberSort) {
  const byName = (a: ReportMember, b: ReportMember) => a.name.localeCompare(b.name);

  return [...members].sort((a, b) =>
    sort === 'name' ? byName(a, b) : b.rate - a.rate || byName(a, b),
  );
}

/**
 * Sizes the columns of a single-row day chart or grid: days share the row evenly, but a column
 * is never wider than 1/REPORT_MIN_GRID_COLUMNS of it, so a 7-day report fills the row exactly.
 */
export function getDayColumnWidth(rowWidth: number, dayCount: number) {
  return rowWidth / Math.max(dayCount, REPORT_MIN_GRID_COLUMNS);
}

/**
 * Sizes the squares of a day grid. `step` is the distance from one square to the next; a row
 * with REPORT_MIN_GRID_COLUMNS or more days ends flush with `rowWidth`.
 */
export function getDayGridMetrics(rowWidth: number, dayCount: number) {
  const columns = Math.max(dayCount, REPORT_MIN_GRID_COLUMNS);
  const gap = Math.min(Math.max(getDayColumnWidth(rowWidth, dayCount) * 0.14, 1.5), 6);
  const squareSize = Math.max((rowWidth - gap * (columns - 1)) / columns, 1);

  return {
    step: squareSize + gap,
    gap,
    squareSize,
    radius: Math.min(squareSize * 0.2, 6),
  };
}

/** Day labels to print under a chart or above a grid without crowding a 30-day row. */
export function shouldLabelDay(index: number, dayCount: number, dayNumber: number) {
  if (dayCount <= 14) return true;
  if (index === 0 || index === dayCount - 1) return true;
  // Multiples of 5, unless they would crowd the first or last label.
  return dayNumber % 5 === 0 && index > 1 && index < dayCount - 2;
}

export const formatPercent = (rate: number) => `${Math.round(rate * 100)}%`;

export const formatAverage = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);
