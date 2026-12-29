import { ApiError, errorResponse, staffUser } from "@/lib/server/auth";
import {
  buildQuizTrackingStudent,
  isMissingProgressColumnError,
} from "@/lib/server/quiz-tracking";
import { getSupabase } from "@/lib/server/supabase";
import { teacherQuizClassSectionIds } from "@/lib/server/teacher-scope";

interface TrackingComment {
  id: string;
  studentId: string;
  attemptId: string | null;
  authorRole: "student" | "admin" | "teacher";
  message: string;
  createdAt: string;
}

async function loadTrackingSessions(
  db: ReturnType<typeof getSupabase>,
  quizId: string,
) {
  const fullResult = await db
    .from("quiz_tracking_sessions")
    .select(
      "user_id, status, started_at, last_seen_at, completed_at, progress_pct",
    )
    .eq("quiz_id", quizId);
  if (!fullResult.error) {
    return {
      data: fullResult.data ?? [],
      trackingAvailable: true,
    };
  }

  const errorCode = (fullResult.error as { code?: string }).code;
  if (errorCode === "PGRST205") {
    return { data: [], trackingAvailable: false };
  }
  if (!isMissingProgressColumnError(fullResult.error)) {
    throw new Error(fullResult.error.message);
  }

  const legacyResult = await db
    .from("quiz_tracking_sessions")
    .select("user_id, status, started_at, last_seen_at, completed_at")
    .eq("quiz_id", quizId);
  if (legacyResult.error) throw new Error(legacyResult.error.message);
  return {
    data: (legacyResult.data ?? []).map((session) => ({
      ...session,
      progress_pct: null,
    })),
    trackingAvailable: true,
  };
}

export async function GET(request: Request) {
  try {
    const staff = await staffUser();
    const quizId = new URL(request.url).searchParams.get("quizId")?.trim();
    if (!quizId) {
      return Response.json(
        { error: "Cần chọn bộ đề để theo dõi." },
        { status: 400 },
      );
    }

    const db = getSupabase();
    const { data: quiz, error: quizError } = await db
      .from("quizzes")
      .select("id, grade, title")
      .eq("id", quizId)
      .maybeSingle();
    if (quizError) throw new Error(quizError.message);
    if (!quiz) {
      return Response.json(
        { error: "Không tìm thấy bộ đề." },
        { status: 404 },
      );
    }

    let teacherStudentIds: string[] | null = null;
    if (staff.role === "teacher") {
      const sectionIds = await teacherQuizClassSectionIds(
        db,
        staff.id,
        quizId,
        Number(quiz.grade),
      );
      if (sectionIds.length === 0) {
        throw new ApiError("Bộ đề không được gán cho lớp bạn phụ trách.", 403);
      }
      const { data: enrollments, error: enrollmentError } = await db
        .from("student_enrollments")
        .select("user_id")
        .in("class_section_id", sectionIds);
      if (enrollmentError) throw new Error(enrollmentError.message);
      teacherStudentIds = [
        ...new Set((enrollments ?? []).map((row) => String(row.user_id))),
      ];
    }

    const studentQuery = async () => {
      if (teacherStudentIds?.length === 0) return { data: [], error: null };
      let query = db
        .from("users")
        .select(
          "id, full_name, username, grade, class_name, avatar_icon, is_active",
        )
        .eq("role", "student")
        .eq("grade", Number(quiz.grade))
        .eq("is_active", true);
      if (teacherStudentIds) query = query.in("id", teacherStudentIds);
      return query.order("class_name").order("full_name");
    };

    const [
      studentsResult,
      attemptsResult,
      sessionsResult,
      remindersResult,
    ] = await Promise.all([
      studentQuery(),
      db
        .from("quiz_attempts")
        .select(
          "id, user_id, completed_at, duration_seconds, score, total_questions, wrong_question_ids, answers_snapshot",
        )
        .eq("quiz_id", quizId)
        .order("completed_at", { ascending: false }),
      loadTrackingSessions(db, quizId),
      db
        .from("quiz_reminders")
        .select("student_id")
        .eq("quiz_id", quizId),
    ]);
    if (studentsResult.error) throw new Error(studentsResult.error.message);
    if (attemptsResult.error) throw new Error(attemptsResult.error.message);
    const trackingAvailable = sessionsResult.trackingAvailable;
    const remindersError = remindersResult.error as { code?: string } | null;
    if (remindersResult.error && remindersError?.code !== "PGRST205") {
      throw new Error(remindersResult.error.message);
    }

    const latestAttempts = new Map<
      string,
      (typeof attemptsResult.data)[number]
    >();
    const visibleStudentIds = new Set(
      (studentsResult.data ?? []).map((student) => String(student.id)),
    );
    for (const attempt of attemptsResult.data ?? []) {
      const studentId = String(attempt.user_id);
      if (visibleStudentIds.has(studentId) && !latestAttempts.has(studentId)) {
        latestAttempts.set(studentId, attempt);
      }
    }
    const sessions = new Map(
      (sessionsResult.data ?? [])
        .filter((session) =>
          visibleStudentIds.has(String(session.user_id)),
        )
        .map((session) => [String(session.user_id), session]),
    );
    const remindedStudentIds = new Set(
      (remindersError?.code === "PGRST205"
        ? []
        : (remindersResult.data ?? [])
      )
        .filter((reminder) =>
          visibleStudentIds.has(String(reminder.student_id)),
        )
        .map((reminder) => String(reminder.student_id)),
    );
    const studentIds = (studentsResult.data ?? []).map((student) =>
      String(student.id),
    );
    const commentsResult =
      studentIds.length > 0
        ? await db
            .from("student_comment_messages")
            .select(
              "id, student_id, attempt_id, author_role, message, created_at",
            )
            .in("student_id", studentIds)
            .order("created_at")
            .order("id")
        : { data: [], error: null };
    if (commentsResult.error) throw new Error(commentsResult.error.message);
    const messagesByAttempt = new Map<string, TrackingComment[]>();
    const messagesByStudent = new Map<string, TrackingComment[]>();
    for (const row of commentsResult.data ?? []) {
      const attemptId = row.attempt_id ? String(row.attempt_id) : "";
      const studentId = String(row.student_id);
      const message: TrackingComment = {
        id: String(row.id),
        studentId,
        attemptId: attemptId || null,
        authorRole: row.author_role,
        message: String(row.message),
        createdAt: String(row.created_at),
      };
      if (!attemptId) {
        const messages = messagesByStudent.get(studentId) ?? [];
        messages.push(message);
        messagesByStudent.set(studentId, messages);
        continue;
      }
      const messages = messagesByAttempt.get(attemptId) ?? [];
      messages.push(message);
      messagesByAttempt.set(attemptId, messages);
    }
    const now = new Date();

    return Response.json({
      quiz: {
        id: String(quiz.id),
        title: String(quiz.title),
        grade: Number(quiz.grade),
      },
      trackingAvailable,
      remindedStudentIds: [...remindedStudentIds],
      students: (studentsResult.data ?? []).map((student) => {
        const studentId = String(student.id);
        const trackingStudent = buildQuizTrackingStudent(
          studentId,
          latestAttempts.get(studentId),
          sessions.get(studentId),
          now,
        );
        const messages =
          trackingStudent.status === "completed"
            ? (trackingStudent.attemptId
                ? (messagesByAttempt.get(trackingStudent.attemptId) ?? [])
                : [])
            : (messagesByStudent.get(studentId) ?? []);
        return {
          id: String(student.id),
          fullName: String(student.full_name),
          username: String(student.username),
          grade: Number(student.grade),
          className: String(student.class_name),
          avatarIcon: String(student.avatar_icon),
          ...trackingStudent,
          messages,
        };
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
