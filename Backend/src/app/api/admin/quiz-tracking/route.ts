import { errorResponse, staffUser } from "@/lib/server/auth";
import { buildQuizTrackingStudent } from "@/lib/server/quiz-tracking";
import { getSupabase } from "@/lib/server/supabase";

export async function GET(request: Request) {
  try {
    await staffUser();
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

    const [studentsResult, attemptsResult, sessionsResult] = await Promise.all([
      db
        .from("users")
        .select(
          "id, full_name, username, grade, class_name, avatar_icon, is_active",
        )
        .eq("role", "student")
        .eq("grade", Number(quiz.grade))
        .eq("is_active", true)
        .order("class_name")
        .order("full_name"),
      db
        .from("quiz_attempts")
        .select(
          "id, user_id, completed_at, duration_seconds, score, total_questions, wrong_question_ids, answers_snapshot",
        )
        .eq("quiz_id", quizId)
        .order("completed_at", { ascending: false }),
      db
        .from("quiz_tracking_sessions")
        .select("user_id, status, started_at, last_seen_at, completed_at")
        .eq("quiz_id", quizId),
    ]);
    if (studentsResult.error) throw new Error(studentsResult.error.message);
    if (attemptsResult.error) throw new Error(attemptsResult.error.message);
    const sessionsError = sessionsResult.error as { code?: string } | null;
    const trackingAvailable = sessionsError?.code !== "PGRST205";
    if (sessionsResult.error && trackingAvailable) {
      throw new Error(sessionsResult.error.message);
    }

    const latestAttempts = new Map<
      string,
      (typeof attemptsResult.data)[number]
    >();
    for (const attempt of attemptsResult.data ?? []) {
      const studentId = String(attempt.user_id);
      if (!latestAttempts.has(studentId)) {
        latestAttempts.set(studentId, attempt);
      }
    }
    const sessions = new Map(
      (trackingAvailable ? (sessionsResult.data ?? []) : []).map((session) => [
        String(session.user_id),
        session,
      ]),
    );
    const attemptIds = [...latestAttempts.values()].map((attempt) =>
      String(attempt.id),
    );
    const commentsResult =
      attemptIds.length > 0
        ? await db
            .from("student_comment_messages")
            .select(
              "id, student_id, attempt_id, author_role, message, created_at",
            )
            .in("attempt_id", attemptIds)
            .order("created_at")
            .order("id")
        : { data: [], error: null };
    if (commentsResult.error) throw new Error(commentsResult.error.message);
    const messagesByAttempt = new Map<
      string,
      Array<{
        id: string;
        studentId: string;
        attemptId: string;
        authorRole: "student" | "admin" | "teacher";
        message: string;
        createdAt: string;
      }>
    >();
    for (const row of commentsResult.data ?? []) {
      const attemptId = row.attempt_id ? String(row.attempt_id) : "";
      if (!attemptId) continue;
      const messages = messagesByAttempt.get(attemptId) ?? [];
      messages.push({
        id: String(row.id),
        studentId: String(row.student_id),
        attemptId,
        authorRole: row.author_role,
        message: String(row.message),
        createdAt: String(row.created_at),
      });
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
      students: (studentsResult.data ?? []).map((student) => {
        const trackingStudent = buildQuizTrackingStudent(
          String(student.id),
          latestAttempts.get(String(student.id)),
          sessions.get(String(student.id)),
          now,
        );
        return {
          id: String(student.id),
          fullName: String(student.full_name),
          username: String(student.username),
          grade: Number(student.grade),
          className: String(student.class_name),
          avatarIcon: String(student.avatar_icon),
          ...trackingStudent,
          messages: trackingStudent.attemptId
            ? messagesByAttempt.get(trackingStudent.attemptId) ?? []
            : [],
        };
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
