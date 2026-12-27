export interface LeaderboardStudentRow {
  id: string;
  full_name: string;
  avatar_icon: string;
  total_stars: number;
}

export interface LeaderboardAttemptRow {
  user_id: string;
  quiz_id: string;
  score: number;
  total_questions: number;
  stars_earned: number;
  duration_seconds: number | null;
  completed_at: string;
}

export interface StudentLeaderboardEntry {
  id: string;
  fullName: string;
  avatarIcon: string;
  value: number;
  stars: number;
  completedQuizzes: number;
  attemptsCount: number;
  accuracyPct: number;
  studySeconds: number;
}

export interface StudentLeaderboards {
  stars: StudentLeaderboardEntry[];
  completedQuizzes: StudentLeaderboardEntry[];
  accuracy: StudentLeaderboardEntry[];
}

export interface WeeklyStudentLeaderboards {
  weekNumber: number;
  weekYear: number;
  startDate: string;
  endDate: string;
  leaderboards: StudentLeaderboards;
}

interface StudentStats {
  user: LeaderboardStudentRow;
  quizIds: Set<string>;
  correctAnswers: number;
  totalQuestions: number;
  attemptsCount: number;
  studySeconds: number;
}

const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const WEEK_MILLISECONDS = 7 * DAY_MILLISECONDS;
const VIETNAM_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function vietnamDateKey(date: Date): string | null {
  if (Number.isNaN(date.getTime())) return null;

  let year = "";
  let month = "";
  let day = "";
  for (const part of VIETNAM_DATE_FORMATTER.formatToParts(date)) {
    if (part.type === "year") year = part.value;
    if (part.type === "month") month = part.value;
    if (part.type === "day") day = part.value;
  }

  return year && month && day ? `${year}-${month}-${day}` : null;
}

function dateFromKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function getCurrentVietnamWeek(now: Date) {
  const todayKey = vietnamDateKey(now);
  if (!todayKey) throw new Error("Ngày hiện tại không hợp lệ.");

  const today = dateFromKey(todayKey);
  const daysSinceMonday = (today.getUTCDay() + 6) % 7;
  const monday = new Date(today.getTime() - daysSinceMonday * DAY_MILLISECONDS);
  const sunday = new Date(monday.getTime() + 6 * DAY_MILLISECONDS);
  const weekThursday = new Date(monday.getTime() + 3 * DAY_MILLISECONDS);
  const weekYear = weekThursday.getUTCFullYear();
  const januaryFourth = new Date(Date.UTC(weekYear, 0, 4));
  const firstWeekMonday = new Date(
    januaryFourth.getTime() -
      ((januaryFourth.getUTCDay() + 6) % 7) * DAY_MILLISECONDS,
  );

  return {
    weekNumber:
      Math.floor((monday.getTime() - firstWeekMonday.getTime()) / WEEK_MILLISECONDS) +
      1,
    weekYear,
    startDate: monday.toISOString().slice(0, 10),
    endDate: sunday.toISOString().slice(0, 10),
  };
}

export function buildStudentLeaderboards(
  students: LeaderboardStudentRow[],
  attempts: LeaderboardAttemptRow[],
): StudentLeaderboards {
  const stats = new Map<string, StudentStats>(
    students.map((user) => [
      user.id,
      {
        user,
        quizIds: new Set<string>(),
        correctAnswers: 0,
        totalQuestions: 0,
        attemptsCount: 0,
        studySeconds: 0,
      },
    ]),
  );

  for (const attempt of attempts) {
    const student = stats.get(attempt.user_id);
    if (!student) continue;
    student.quizIds.add(attempt.quiz_id);
    student.correctAnswers += Number(attempt.score);
    student.totalQuestions += Number(attempt.total_questions);
    student.attemptsCount += 1;
    student.studySeconds += Number(attempt.duration_seconds ?? 0);
  }

  const rank = (
    valueFor: (
      student: StudentStats,
    ) => { value: number; sortValue: number; tieBreakValue?: number } | null,
  ): StudentLeaderboardEntry[] =>
    [...stats.values()]
      .map((student) => ({
        student,
        metric: valueFor(student),
      }))
      .filter(
        (
          entry,
        ): entry is {
          student: StudentStats;
          metric: {
            value: number;
            sortValue: number;
            tieBreakValue?: number;
          };
        } => entry.metric !== null,
      )
      .sort(
        (left, right) =>
          right.metric.sortValue - left.metric.sortValue ||
          (right.metric.tieBreakValue ?? 0) -
            (left.metric.tieBreakValue ?? 0) ||
          left.student.user.full_name.localeCompare(
            right.student.user.full_name,
            "vi",
          ) ||
          left.student.user.id.localeCompare(right.student.user.id),
      )
      .slice(0, 3)
      .map(({ student, metric }) => ({
        id: student.user.id,
        fullName: student.user.full_name,
        avatarIcon: student.user.avatar_icon,
        value: metric.value,
        stars: Number(student.user.total_stars),
        completedQuizzes: student.quizIds.size,
        attemptsCount: student.attemptsCount,
        accuracyPct:
          student.totalQuestions > 0
            ? Math.round(
                (student.correctAnswers / student.totalQuestions) * 100,
              )
            : 0,
        studySeconds: student.studySeconds,
      }));

  return {
    stars: rank((student) => {
      const value = Number(student.user.total_stars);
      return value > 0 ? { value, sortValue: value } : null;
    }),
    completedQuizzes: rank((student) => {
      const value = student.quizIds.size;
      return value > 0 ? { value, sortValue: value } : null;
    }),
    accuracy: rank((student) => {
      if (student.totalQuestions === 0) return null;
      const accuracyPct =
        (student.correctAnswers / student.totalQuestions) * 100;
      const value = Math.round(accuracyPct);
      return {
        value,
        sortValue: value,
        tieBreakValue: student.quizIds.size,
      };
    }),
  };
}

export function buildWeeklyStudentLeaderboards(
  students: LeaderboardStudentRow[],
  attempts: LeaderboardAttemptRow[],
  now: Date = new Date(),
): WeeklyStudentLeaderboards {
  const week = getCurrentVietnamWeek(now);
  const weeklyAttempts: LeaderboardAttemptRow[] = [];
  const weeklyStars = new Map(students.map((student) => [student.id, 0]));

  for (const attempt of attempts) {
    const completedAt = new Date(attempt.completed_at);
    const completedDate = vietnamDateKey(completedAt);
    if (
      !completedDate ||
      completedDate < week.startDate ||
      completedDate > week.endDate
    ) {
      continue;
    }

    weeklyAttempts.push(attempt);
    weeklyStars.set(
      attempt.user_id,
      (weeklyStars.get(attempt.user_id) ?? 0) + Number(attempt.stars_earned),
    );
  }

  return {
    ...week,
    leaderboards: buildStudentLeaderboards(
      students.map((student) => ({
        ...student,
        total_stars: weeklyStars.get(student.id) ?? 0,
      })),
      weeklyAttempts,
    ),
  };
}
