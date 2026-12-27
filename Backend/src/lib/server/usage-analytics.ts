const VIETNAM_TIME_ZONE = "Asia/Ho_Chi_Minh";
const VIETNAM_UTC_OFFSET = "+07:00";

export interface UsageAnalyticsStudent {
  id: string;
  classSectionId: string;
  grade: number;
  className: string;
}

export interface UsageAnalyticsClass {
  id: string;
  grade: number;
  className: string;
}

export interface UsageAnalyticsAttempt {
  userId: string;
  classSectionId: string | null;
  completedAt: string;
  score: number;
  totalQuestions: number;
}

export interface UsageAnalyticsInput {
  students: UsageAnalyticsStudent[];
  classes: UsageAnalyticsClass[];
  attempts: UsageAnalyticsAttempt[];
  today: string;
  rangeDays: 30 | 90 | 365;
}

function dateKeyFromParts(parts: Intl.DateTimeFormatPart[]): string {
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return `${values.get("year")}-${values.get("month")}-${values.get("day")}`;
}

export function vietnamDateKey(date: Date): string {
  return dateKeyFromParts(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: VIETNAM_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date),
  );
}

export function addDateDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function vietnamDateStartUtc(dateKey: string): string {
  return new Date(`${dateKey}T00:00:00${VIETNAM_UTC_OFFSET}`).toISOString();
}

export function usageAnalyticsCutoff(
  now: Date,
  academicYearEndDate: string,
): { endDate: string; asOf: string; isLive: boolean } {
  const currentDate = vietnamDateKey(now);
  if (currentDate <= academicYearEndDate) {
    return {
      endDate: currentDate,
      asOf: now.toISOString(),
      isLive: true,
    };
  }

  const dayAfterYearEnd = vietnamDateStartUtc(
    addDateDays(academicYearEndDate, 1),
  );
  return {
    endDate: academicYearEndDate,
    asOf: new Date(new Date(dayAfterYearEnd).getTime() - 1).toISOString(),
    isLive: false,
  };
}

function roundedPercent(numerator: number, denominator: number): number | null {
  return denominator > 0
    ? Math.round((numerator / denominator) * 1000) / 10
    : null;
}

function getActiveUsers(
  activityByUser: Map<string, Set<string>>,
  startDate: string,
  endDate: string,
): Set<string> {
  const activeUsers = new Set<string>();
  for (const [userId, activityDates] of activityByUser) {
    for (const date of activityDates) {
      if (date >= startDate && date <= endDate) {
        activeUsers.add(userId);
        break;
      }
    }
  }
  return activeUsers;
}

export function buildUsageAnalytics(input: UsageAnalyticsInput) {
  const rangeStart = addDateDays(input.today, -(input.rangeDays - 1));
  const studentIds = new Set(input.students.map((student) => student.id));
  const studentById = new Map(input.students.map((student) => [student.id, student]));
  const classById = new Map(input.classes.map((section) => [section.id, section]));
  const activityByUser = new Map<string, Set<string>>();
  const attemptsByDate = new Map<string, Set<string>>();
  const attemptsInRange: UsageAnalyticsAttempt[] = [];
  const firstActivityByUser = new Map<string, string>();

  for (const attempt of input.attempts) {
    if (!studentIds.has(attempt.userId)) continue;
    const date = vietnamDateKey(new Date(attempt.completedAt));
    const userDates = activityByUser.get(attempt.userId) ?? new Set<string>();
    userDates.add(date);
    activityByUser.set(attempt.userId, userDates);

    const usersOnDate = attemptsByDate.get(date) ?? new Set<string>();
    usersOnDate.add(attempt.userId);
    attemptsByDate.set(date, usersOnDate);

    const firstDate = firstActivityByUser.get(attempt.userId);
    if (!firstDate || date < firstDate) firstActivityByUser.set(attempt.userId, date);

    if (date >= rangeStart && date <= input.today) {
      attemptsInRange.push(attempt);
    }
  }

  const series = Array.from({ length: input.rangeDays }, (_, index) => {
    const date = addDateDays(rangeStart, index);
    const wauStart = addDateDays(date, -6);
    const mauStart = addDateDays(date, -29);
    return {
      date,
      dau: attemptsByDate.get(date)?.size ?? 0,
      wau: getActiveUsers(activityByUser, wauStart, date).size,
      mau: getActiveUsers(activityByUser, mauStart, date).size,
    };
  });

  let totalCorrect = 0;
  let totalQuestions = 0;
  for (const attempt of attemptsInRange) {
    if (attempt.totalQuestions <= 0) continue;
    totalCorrect += attempt.score;
    totalQuestions += attempt.totalQuestions;
  }

  const activeUserIds = getActiveUsers(activityByUser, rangeStart, input.today);
  const retention = [1, 7, 30].map((daysAfterFirstAttempt) => {
    let eligibleUsers = 0;
    let returnedUsers = 0;
    for (const [userId, firstDate] of firstActivityByUser) {
      if (firstDate < rangeStart || firstDate > input.today) continue;
      const returnDate = addDateDays(firstDate, daysAfterFirstAttempt);
      if (returnDate > input.today) continue;
      eligibleUsers += 1;
      if (activityByUser.get(userId)?.has(returnDate)) returnedUsers += 1;
    }
    return {
      day: daysAfterFirstAttempt,
      eligibleUsers,
      returnedUsers,
      ratePct: roundedPercent(returnedUsers, eligibleUsers),
    };
  });

  const classStats = new Map<
    string,
    {
      activeStudents: number;
      activeInRange: Set<string>;
      attempts: number;
      score: number;
      totalQuestions: number;
    }
  >();
  for (const student of input.students) {
    const stats = classStats.get(student.classSectionId) ?? {
      activeStudents: 0,
      activeInRange: new Set<string>(),
      attempts: 0,
      score: 0,
      totalQuestions: 0,
    };
    stats.activeStudents += 1;
    classStats.set(student.classSectionId, stats);
  }
  for (const attempt of attemptsInRange) {
    const student = studentById.get(attempt.userId);
    if (!student) continue;
    const stats = classStats.get(student.classSectionId);
    if (!stats) continue;
    stats.activeInRange.add(attempt.userId);
    stats.attempts += 1;
    if (attempt.totalQuestions > 0) {
      stats.score += attempt.score;
      stats.totalQuestions += attempt.totalQuestions;
    }
  }

  const classes = [...classStats.entries()]
    .map(([id, stats]) => {
      const section = classById.get(id);
      const firstStudent = input.students.find(
        (student) => student.classSectionId === id,
      );
      return {
        id,
        grade: section?.grade ?? firstStudent?.grade ?? 0,
        className: section?.className ?? firstStudent?.className ?? "",
        students: stats.activeStudents,
        activeStudents: stats.activeInRange.size,
        attempts: stats.attempts,
        accuracyPct: roundedPercent(stats.score, stats.totalQuestions),
      };
    })
    .sort(
      (first, second) =>
        first.grade - second.grade ||
        first.className.localeCompare(second.className, "vi"),
    );

  const mostRecent = series.at(-1);
  return {
    range: { startDate: rangeStart, endDate: input.today, days: input.rangeDays },
    totals: {
      students: input.students.length,
      activeStudents: activeUserIds.size,
      attempts: attemptsInRange.length,
      newUsers: [...firstActivityByUser.values()].filter(
        (date) => date >= rangeStart && date <= input.today,
      ).length,
      accuracyPct: roundedPercent(totalCorrect, totalQuestions),
      dau: mostRecent?.dau ?? 0,
      wau: mostRecent?.wau ?? 0,
      mau: mostRecent?.mau ?? 0,
    },
    activityFunnel: [
      { label: "Tổng học sinh", users: input.students.length },
      { label: "MAU · 30 ngày", users: mostRecent?.mau ?? 0 },
      { label: "WAU · 7 ngày", users: mostRecent?.wau ?? 0 },
      { label: "DAU · ngày chốt", users: mostRecent?.dau ?? 0 },
    ],
    retention,
    series,
    classes,
  };
}
