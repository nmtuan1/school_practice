import type {
  QuizTrackingStatus,
  QuizTrackingStudent,
} from "@/lib/types";

export interface TrackingAttemptRow {
  id: string;
  user_id: string;
  completed_at: string;
  duration_seconds: number | null;
  score: number;
  total_questions: number;
  wrong_question_ids: unknown;
  answers_snapshot: unknown;
}

export interface TrackingSessionRow {
  user_id: string;
  status: string;
  started_at: string;
  last_seen_at: string;
  completed_at: string | null;
}

export const ACTIVE_SESSION_WINDOW_MS = 2 * 60 * 1000;

function snapshotRecord(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, String(item)]),
  );
}

export function buildQuizTrackingStudent(
  studentId: string,
  attempt: TrackingAttemptRow | undefined,
  session: TrackingSessionRow | undefined,
  now: Date,
): QuizTrackingStudent {
  if (attempt) {
    return {
      studentId,
      status: "completed",
      attemptId: attempt.id,
      completedAt: attempt.completed_at,
      durationSeconds: Number(attempt.duration_seconds ?? 0),
      score: Number(attempt.score),
      totalQuestions: Number(attempt.total_questions),
      wrongQuestionIds: Array.isArray(attempt.wrong_question_ids)
        ? attempt.wrong_question_ids.map(String)
        : [],
      answersSnapshot: snapshotRecord(attempt.answers_snapshot),
    };
  }

  if (
    session &&
    session.status === "in_progress" &&
    now.getTime() - new Date(session.last_seen_at).getTime() <
      ACTIVE_SESSION_WINDOW_MS
  ) {
    return {
      studentId,
      status: "in_progress",
      startedAt: session.started_at,
      lastSeenAt: session.last_seen_at,
    };
  }

  const status: QuizTrackingStatus = "not_started";
  return { studentId, status };
}
