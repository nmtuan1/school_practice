import { errorResponse, staffUser } from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";
import {
  aggregateStudentAttempts,
  summarizeStudentActivity,
  type StudentActivityAccumulator,
  type StudentAttemptRow,
} from "@/lib/server/student-activity";

const ATTEMPT_PAGE_SIZE = 1000;

async function loadStudentProgress(db: ReturnType<typeof getSupabase>) {
  const progress = [];
  let offset = 0;

  while (true) {
    const { data, error } = await db
      .from("user_subject_progress")
      .select(
        "user_id, grade, subject, attempts_count, completed_quizzes_count, best_accuracy_pct, stars_earned, last_practiced_at",
      )
      .order("user_id")
      .order("grade")
      .order("subject")
      .range(offset, offset + ATTEMPT_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);

    const rows = data ?? [];
    progress.push(
      ...rows.map((row) => ({
        userId: String(row.user_id),
        grade: Number(row.grade),
        subject: String(row.subject),
        attemptsCount: Number(row.attempts_count),
        completedQuizzesCount: Number(row.completed_quizzes_count),
        bestAccuracyPct: Number(row.best_accuracy_pct),
        starsEarned: Number(row.stars_earned),
        lastPracticedAt: row.last_practiced_at
          ? String(row.last_practiced_at)
          : null,
      })),
    );
    offset += rows.length;
    if (rows.length < ATTEMPT_PAGE_SIZE) break;
  }

  return progress;
}

async function loadStudentActivity(db: ReturnType<typeof getSupabase>) {
  const accumulator: StudentActivityAccumulator = new Map();
  let offset = 0;

  while (true) {
    const { data, error } = await db
      .from("quiz_attempts")
      .select("user_id, quiz_id, score, total_questions")
      .order("id")
      .range(offset, offset + ATTEMPT_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);

    const rows: StudentAttemptRow[] = data ?? [];
    aggregateStudentAttempts(rows, accumulator);
    offset += rows.length;
    if (rows.length < ATTEMPT_PAGE_SIZE) break;
  }

  return summarizeStudentActivity(accumulator);
}

export async function GET() {
  try {
    await staffUser();
    const db = getSupabase();
    const [progress, activity] = await Promise.all([
      loadStudentProgress(db),
      loadStudentActivity(db),
    ]);

    return Response.json({ progress, activity });
  } catch (error) {
    return errorResponse(error);
  }
}
