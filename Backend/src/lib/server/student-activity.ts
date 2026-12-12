export interface StudentAttemptRow {
  user_id: string;
  quiz_id: string;
  score: number;
  total_questions: number;
}

interface StudentActivityAccumulatorEntry {
  attemptsCount: number;
  totalScore: number;
  totalQuestions: number;
  completedQuizIds: Set<string>;
}

export type StudentActivityAccumulator = Map<
  string,
  StudentActivityAccumulatorEntry
>;

export interface StudentActivitySummary {
  userId: string;
  attemptsCount: number;
  completedQuizzesCount: number;
  accuracyPct: number | null;
}

export function aggregateStudentAttempts(
  rows: StudentAttemptRow[],
  accumulator: StudentActivityAccumulator = new Map(),
): StudentActivityAccumulator {
  for (const row of rows) {
    const activity = accumulator.get(row.user_id) ?? {
      attemptsCount: 0,
      totalScore: 0,
      totalQuestions: 0,
      completedQuizIds: new Set<string>(),
    };
    activity.attemptsCount += 1;
    activity.totalScore += Number(row.score);
    activity.totalQuestions += Number(row.total_questions);
    activity.completedQuizIds.add(row.quiz_id);
    accumulator.set(row.user_id, activity);
  }
  return accumulator;
}

export function summarizeStudentActivity(
  accumulator: StudentActivityAccumulator,
): StudentActivitySummary[] {
  return [...accumulator].map(([userId, activity]) => ({
    userId,
    attemptsCount: activity.attemptsCount,
    completedQuizzesCount: activity.completedQuizIds.size,
    accuracyPct:
      activity.totalQuestions === 0
        ? null
        : Math.round((activity.totalScore / activity.totalQuestions) * 100),
  }));
}
