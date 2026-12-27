import { SUBJECT_LIST } from "./subjects";
import type {
  Quiz,
  QuizAttempt,
  SubjectId,
  SubjectProgress,
} from "./types";
import { buildUnresolvedWeakQuestionIdsByQuiz } from "./weak-review";

/** Star rule: below 60% → 1 star, 60–79% → 2 stars, 80–100% → 3 stars. */
export function starsForAccuracy(accuracyPct: number): 1 | 2 | 3 {
  if (accuracyPct >= 80) return 3;
  if (accuracyPct >= 60) return 2;
  return 1;
}

export function accuracyOf(score: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((score / total) * 100);
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs} giây`;
  return `${mins} ph ${String(secs).padStart(2, "0")} gi`;
}

export function formatClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDate(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  const date = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return { date, time };
}

export function quizzesFor(
  quizzes: Quiz[],
  subject: SubjectId,
  grade: number,
): Quiz[] {
  return quizzes
    .filter((q) => q.subject === subject && q.grade === grade && q.isPublished)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function attemptsFor(
  attempts: QuizAttempt[],
  userId: string,
  quizId?: string,
): QuizAttempt[] {
  return attempts
    .filter((a) => a.userId === userId && (!quizId || a.quizId === quizId))
    .sort(
      (a, b) =>
        new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );
}

export function buildSubjectProgress(
  userId: string,
  grade: number,
  quizzes: Quiz[],
  attempts: QuizAttempt[],
  subject: SubjectId,
): SubjectProgress {
  const published = quizzesFor(quizzes, subject, grade);
  const subjectAttempts = attempts.filter(
    (a) => a.userId === userId && a.subject === subject && a.grade === grade,
  );

  const completedQuizIds = new Set(
    subjectAttempts
      .map((a) => a.quizId)
      .filter((id) => published.some((q) => q.id === id)),
  );

  const weak = new Set(
    [...buildUnresolvedWeakQuestionIdsByQuiz(subjectAttempts, published, userId).values()]
      .flatMap((questionIds) => [...questionIds]),
  );

  const lastPracticedAt = subjectAttempts
    .map((a) => a.completedAt)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

  return {
    userId,
    grade,
    subject,
    attemptsCount: subjectAttempts.length,
    completedQuizzesCount: completedQuizIds.size,
    totalQuizzesCount: published.length,
    bestAccuracyPct: subjectAttempts.reduce(
      (best, a) => Math.max(best, Number(a.accuracyPct)),
      0,
    ),
    starsEarned: subjectAttempts.reduce((sum, a) => sum + a.starsEarned, 0),
    weakQuestionIds: [...weak],
    lastPracticedAt,
  };
}

export function buildAllProgress(
  userId: string,
  grade: number,
  quizzes: Quiz[],
  attempts: QuizAttempt[],
): SubjectProgress[] {
  return SUBJECT_LIST.map((s) =>
    buildSubjectProgress(userId, grade, quizzes, attempts, s.id),
  );
}

export interface HistorySummary {
  attemptsCount: number;
  accuracyPct: number;
  starsEarned: number;
  completedQuizzes: number;
  strongest: { subject: SubjectId; accuracyPct: number } | null;
}

export function summariseHistory(progress: SubjectProgress[]): HistorySummary {
  const active = progress.filter((p) => p.attemptsCount > 0);
  const accuracyPct =
    active.length === 0
      ? 0
      : Math.round(
          active.reduce((sum, p) => sum + p.bestAccuracyPct, 0) / active.length,
        );

  const strongest = progress.reduce<SubjectProgress | null>((best, p) => {
    if (p.attemptsCount === 0) return best;
    if (!best) return p;
    return p.bestAccuracyPct > best.bestAccuracyPct ? p : best;
  }, null);

  return {
    attemptsCount: progress.reduce((sum, p) => sum + p.attemptsCount, 0),
    accuracyPct,
    starsEarned: progress.reduce((sum, p) => sum + p.starsEarned, 0),
    completedQuizzes: progress.reduce(
      (sum, p) => sum + p.completedQuizzesCount,
      0,
    ),
    strongest: strongest
      ? {
          subject: strongest.subject,
          accuracyPct: strongest.bestAccuracyPct,
        }
      : null,
  };
}

/** Weighted accuracy across every attempt (sum correct / sum questions). */
export function weightedAccuracy(attempts: QuizAttempt[]): number {
  const total = attempts.reduce((sum, a) => sum + a.totalQuestions, 0);
  if (total === 0) return 0;
  const correct = attempts.reduce((sum, a) => sum + a.score, 0);
  return Math.round((correct / total) * 100);
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
