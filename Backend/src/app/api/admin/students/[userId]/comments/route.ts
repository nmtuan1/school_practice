import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { resolveStudentAcademicContext } from "@/lib/server/academic-years";
import { getSupabase } from "@/lib/server/supabase";
import { assertTeacherStudentAccess } from "@/lib/server/teacher-scope";

const PAGE_SIZE = 1000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function ensureStudent(
  db: ReturnType<typeof getSupabase>,
  userId: string,
) {
  const { data, error } = await db
    .from("users")
    .select("id, username, full_name, avatar_icon, grade, class_name, total_stars, is_active")
    .eq("id", userId)
    .eq("role", "student")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new ApiError("Không tìm thấy tài khoản học sinh.", 404);
  return data;
}

async function loadAttempts(
  db: ReturnType<typeof getSupabase>,
  userId: string,
) {
  const attempts = [];
  let offset = 0;
  while (true) {
    const { data, error } = await db
      .from("quiz_attempts")
      .select(
        "id, quiz_id, subject, grade, score, total_questions, accuracy_pct, stars_earned, duration_seconds, wrong_question_ids, completed_at",
      )
      .eq("user_id", userId)
      .order("completed_at", { ascending: false })
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    attempts.push(...rows);
    offset += rows.length;
    if (rows.length < PAGE_SIZE) break;
  }
  return attempts;
}

async function loadMessages(
  db: ReturnType<typeof getSupabase>,
  userId: string,
) {
  const messages = [];
  let offset = 0;
  while (true) {
    const { data, error } = await db
      .from("student_comment_messages")
      .select("id, student_id, attempt_id, author_role, message, created_at")
      .eq("student_id", userId)
      .order("created_at")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    messages.push(...rows);
    offset += rows.length;
    if (rows.length < PAGE_SIZE) break;
  }
  return messages;
}

function toMessage(row: {
  id: string;
  student_id: string;
  attempt_id: string | null;
  author_role: "student" | "admin" | "teacher";
  message: string;
  created_at: string;
}) {
  return {
    id: String(row.id),
    studentId: String(row.student_id),
    attemptId: row.attempt_id ? String(row.attempt_id) : null,
    authorRole: row.author_role,
    message: String(row.message),
    createdAt: String(row.created_at),
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const staff = await staffUser();
    const { userId } = await context.params;
    if (!UUID_PATTERN.test(userId)) {
      throw new ApiError("Thông tin học sinh không hợp lệ.", 400);
    }

    const db = getSupabase();
    const academicYearId =
      new URL(request.url).searchParams.get("academicYearId") ?? undefined;
    await assertTeacherStudentAccess(db, staff, userId, academicYearId);
    const academicContext = await resolveStudentAcademicContext(
      db,
      userId,
      academicYearId,
    );
    const [
      student,
      progressResult,
      attempts,
      messages,
      remindersResult,
    ] = await Promise.all([
      ensureStudent(db, userId),
      db
        .from("user_subject_progress")
        .select(
          "grade, subject, attempts_count, completed_quizzes_count, best_accuracy_pct, stars_earned, last_practiced_at",
        )
        .eq("user_id", userId)
        .order("grade")
        .order("subject"),
      loadAttempts(db, userId),
      loadMessages(db, userId),
      db
        .from("quiz_reminders")
        .select("id, student_id, quiz_id, message, created_at")
        .eq("student_id", userId)
        .is("dismissed_at", null)
        .order("created_at", { ascending: false }),
    ]);
    if (progressResult.error) throw new Error(progressResult.error.message);
    if (remindersResult.error) {
      throw new Error(remindersResult.error.message);
    }
    const currentStudent = academicContext
      ? {
          ...student,
          grade: academicContext.classSection.grade,
          class_name: academicContext.classSection.className,
        }
      : student;

    const quizIds = [...new Set(attempts.map((attempt) => String(attempt.quiz_id)))];
    const quizResult =
      quizIds.length > 0
        ? await db
            .from("quizzes")
            .select("id, title")
            .in("id", quizIds)
        : { data: [], error: null };
    if (quizResult.error) throw new Error(quizResult.error.message);

    const quizDetails = new Map(
      (quizResult.data ?? []).map((quiz) => [
        String(quiz.id),
        { title: String(quiz.title) },
      ]),
    );
    const messagesByAttempt = new Map<string, ReturnType<typeof toMessage>[]>();
    const overallMessages: ReturnType<typeof toMessage>[] = [];
    for (const row of messages) {
      const message = toMessage(row);
      if (!message.attemptId) {
        overallMessages.push(message);
      } else {
        const thread = messagesByAttempt.get(message.attemptId) ?? [];
        thread.push(message);
        messagesByAttempt.set(message.attemptId, thread);
      }
    }

    return Response.json({
      student: {
        id: String(currentStudent.id),
        username: String(currentStudent.username),
        fullName: String(currentStudent.full_name),
        avatarIcon: String(currentStudent.avatar_icon),
        grade: Number(currentStudent.grade),
        className: String(currentStudent.class_name),
        totalStars: Number(currentStudent.total_stars),
        isActive: Boolean(currentStudent.is_active),
      },
      progress: (progressResult.data ?? []).map((row) => ({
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
      overallMessages,
      quizReminders: (remindersResult.data ?? []).map((row) => ({
        id: String(row.id),
        studentId: String(row.student_id),
        quizId: String(row.quiz_id),
        message: String(row.message),
        createdAt: String(row.created_at),
      })),
      attempts: attempts.map((attempt) => ({
        attemptId: String(attempt.id),
        quizId: String(attempt.quiz_id),
        quizTitle:
          quizDetails.get(String(attempt.quiz_id))?.title ??
          String(attempt.quiz_id),
        subject: String(attempt.subject),
        grade: Number(attempt.grade),
        score: Number(attempt.score),
        totalQuestions: Number(attempt.total_questions),
        accuracyPct: Number(attempt.accuracy_pct),
        starsEarned: Number(attempt.stars_earned),
        durationSeconds: Number(attempt.duration_seconds ?? 0),
        wrongQuestionIds: Array.isArray(attempt.wrong_question_ids)
          ? attempt.wrong_question_ids.map(String)
          : [],
        completedAt: String(attempt.completed_at),
        messages: messagesByAttempt.get(String(attempt.id)) ?? [],
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const staff = await staffUser();
    const { userId } = await context.params;
    if (!UUID_PATTERN.test(userId)) {
      throw new ApiError("Thông tin học sinh không hợp lệ.", 400);
    }

    const db = getSupabase();
    await assertTeacherStudentAccess(db, staff, userId);
    await ensureStudent(db, userId);
    const body = await readJson(request);
    if (
      typeof body.message !== "string" ||
      body.message.trim().length === 0 ||
      body.message.length > 2000 ||
      (body.attemptId !== undefined &&
        body.attemptId !== null &&
        (typeof body.attemptId !== "string" ||
          !UUID_PATTERN.test(body.attemptId)))
    ) {
      throw new ApiError("Thông tin nhận xét không hợp lệ.", 400);
    }

    const attemptId =
      typeof body.attemptId === "string" ? body.attemptId : null;
    if (attemptId) {
      const { data: attempt, error: attemptError } = await db
        .from("quiz_attempts")
        .select("id")
        .eq("id", attemptId)
        .eq("user_id", userId)
        .maybeSingle();
      if (attemptError) throw new Error(attemptError.message);
      if (!attempt) throw new ApiError("Không tìm thấy lượt làm bài.", 404);
    }

    const { data, error } = await db
      .from("student_comment_messages")
      .insert({
        student_id: userId,
        attempt_id: attemptId,
        author_id: staff.id,
        author_role: staff.role,
        message: body.message.trim(),
      })
      .select("id, student_id, attempt_id, author_role, message, created_at")
      .single();
    if (error) throw new Error(error.message);

    return Response.json({ message: toMessage(data) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const staff = await staffUser();
    const { userId } = await context.params;
    if (!UUID_PATTERN.test(userId)) {
      throw new ApiError("Thông tin học sinh không hợp lệ.", 400);
    }

    const body = await readJson(request);
    const commentId =
      typeof body.commentId === "string" ? body.commentId.trim() : "";
    if (
      !UUID_PATTERN.test(commentId) ||
      typeof body.message !== "string" ||
      body.message.trim().length === 0 ||
      body.message.length > 2000
    ) {
      throw new ApiError("Thông tin nhận xét chỉnh sửa không hợp lệ.", 400);
    }

    const db = getSupabase();
    await assertTeacherStudentAccess(db, staff, userId);
    await ensureStudent(db, userId);
    const { data, error } = await db
      .from("student_comment_messages")
      .update({ message: body.message.trim() })
      .eq("id", commentId)
      .eq("student_id", userId)
      .in("author_role", ["admin", "teacher"])
      .select("id, student_id, attempt_id, author_role, message, created_at")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) {
      throw new ApiError("Không tìm thấy nhận xét của giáo viên.", 404);
    }

    return Response.json({ message: toMessage(data) });
  } catch (error) {
    return errorResponse(error);
  }
}
