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
}

export interface StudentLeaderboardEntry {
  id: string;
  fullName: string;
  avatarIcon: string;
  value: number;
}

export interface StudentLeaderboards {
  stars: StudentLeaderboardEntry[];
  completedQuizzes: StudentLeaderboardEntry[];
  accuracy: StudentLeaderboardEntry[];
}

interface StudentStats {
  user: LeaderboardStudentRow;
  quizIds: Set<string>;
  correctAnswers: number;
  totalQuestions: number;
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
      },
    ]),
  );

  for (const attempt of attempts) {
    const student = stats.get(attempt.user_id);
    if (!student) continue;
    student.quizIds.add(attempt.quiz_id);
    student.correctAnswers += Number(attempt.score);
    student.totalQuestions += Number(attempt.total_questions);
  }

  const rank = (
    valueFor: (
      student: StudentStats,
    ) => { value: number; sortValue: number } | null,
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
          metric: { value: number; sortValue: number };
        } => entry.metric !== null,
      )
      .sort(
        (left, right) =>
          right.metric.sortValue - left.metric.sortValue ||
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
      const sortValue =
        (student.correctAnswers / student.totalQuestions) * 100;
      return { value: Math.round(sortValue), sortValue };
    }),
  };
}
