import { errorResponse, staffUser } from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";
import { teacherStudentIds } from "@/lib/server/teacher-scope";
import {
  aggregateStudentAttempts,
  summarizeStudentActivity,
  type StudentActivityAccumulator,
  type StudentAttemptRow,
} from "@/lib/server/student-activity";

const ATTEMPT_PAGE_SIZE = 1000;

async function loadStudentProgress(
  db: ReturnType<typeof getSupabase>,
  studentIds: string[] | null,
) {
  if (studentIds?.length === 0) return [];
  const progress = [];
  let offset = 0;

  while (true) {
    let query = db
      .from("user_subject_progress")
      .select(
        "user_id, grade, subject, attempts_count, completed_quizzes_count, best_accuracy_pct, stars_earned, last_practiced_at",
      );
    if (studentIds) query = query.in("user_id", studentIds);
    const { data, error } = await query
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

async function loadStudentActivity(
  db: ReturnType<typeof getSupabase>,
  studentIds: string[] | null,
) {
  if (studentIds?.length === 0) return [];
  const accumulator: StudentActivityAccumulator = new Map();
  let offset = 0;

  while (true) {
    let query = db
      .from("quiz_attempts")
      .select("user_id, quiz_id, score, total_questions");
    if (studentIds) query = query.in("user_id", studentIds);
    const { data, error } = await query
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
    const staff = await staffUser();
    const db = getSupabase();
    const studentIds =
      staff.role === "teacher"
        ? await teacherStudentIds(db, staff.id)
        : null;
    const [progress, activity] = await Promise.all([
      loadStudentProgress(db, studentIds),
      loadStudentActivity(db, studentIds),
    ]);

    return Response.json({ progress, activity });
  } catch (error) {
    return errorResponse(error);
  }
}
