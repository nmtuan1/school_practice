import {
  currentUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import {
  assignedQuizGrades,
  requireStudentAcademicContext,
} from "@/lib/server/academic-years";
import { settingsFromRows, toAttempt, toQuiz } from "@/lib/server/models";
import { isCorrectQuizAnswer } from "@/lib/server/quiz-answers";
import { getSupabase } from "@/lib/server/supabase";
import { accuracyOf, starsForAccuracy } from "@/lib/scoring";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function syncCompletedAttempt(
  db: ReturnType<typeof getSupabase>,
  userId: string,
  quizId: string,
) {
  const now = new Date().toISOString();
  const trackingResult = await db.from("quiz_tracking_sessions").upsert(
    {
      user_id: userId,
      quiz_id: quizId,
      status: "completed",
      started_at: now,
      last_seen_at: now,
      completed_at: now,
    },
    { onConflict: "user_id,quiz_id" },
  );
  if (trackingResult.error) {
    console.error(
      "Không thể cập nhật phiên theo dõi sau khi lưu kết quả:",
      trackingResult.error,
    );
  }
  const reminderResult = await db
    .from("quiz_reminders")
    .update({ dismissed_at: now })
    .eq("student_id", userId)
    .eq("quiz_id", quizId)
    .is("dismissed_at", null);
  if (reminderResult.error) {
    console.error(
      "Không thể xác nhận lời nhắc sau khi lưu kết quả:",
      reminderResult.error,
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới có thể lưu kết quả làm bài.", 403);
    }
    const body = (await readJson(request)) as {
      submissionId?: unknown;
      quizId?: unknown;
      questionIds?: unknown;
      answersSnapshot?: unknown;
      durationSeconds?: unknown;
    };
    if (
      typeof body.submissionId !== "string" ||
      !UUID_PATTERN.test(body.submissionId) ||
      typeof body.quizId !== "string" ||
      !Array.isArray(body.questionIds) ||
      !body.questionIds.every((id) => typeof id === "string") ||
      !body.answersSnapshot ||
      typeof body.answersSnapshot !== "object" ||
      Array.isArray(body.answersSnapshot) ||
      typeof body.durationSeconds !== "number" ||
      !Number.isFinite(body.durationSeconds) ||
      body.durationSeconds < 0 ||
      body.durationSeconds > 86400
    ) {
      throw new ApiError("Thông tin kết quả làm bài không hợp lệ.", 400);
    }

    const db = getSupabase();
    const existingAttemptResult = await db
      .from("quiz_attempts")
      .select("*")
      .eq("user_id", user.id)
      .eq("submission_id", body.submissionId)
      .maybeSingle();
    if (existingAttemptResult.error) {
      throw new Error(existingAttemptResult.error.message);
    }
    if (existingAttemptResult.data) {
      if (existingAttemptResult.data.quiz_id !== body.quizId) {
        throw new ApiError(
          "Mã gửi kết quả này đã được dùng cho một bộ đề khác.",
          409,
        );
      }
      await syncCompletedAttempt(
        db,
        user.id,
        String(existingAttemptResult.data.quiz_id),
      );
      return Response.json(
        { attempt: toAttempt(existingAttemptResult.data) },
        { status: 200 },
      );
    }

    const studentContext = await requireStudentAcademicContext(db, user.id);
    const assignedGrades = await assignedQuizGrades(db, studentContext);
    const [quizResult, settingsResult] = await Promise.all([
      db
        .from("quizzes")
        .select("*")
        .eq("id", body.quizId)
        .eq("is_published", true)
        .maybeSingle(),
      db.from("app_settings").select("key, value"),
    ]);
    if (quizResult.error) throw new Error(quizResult.error.message);
    if (settingsResult.error) throw new Error(settingsResult.error.message);
    if (!quizResult.data) {
      throw new ApiError("Không tìm thấy bộ đề đã phát hành.", 404);
    }
    const quizRow = quizResult.data;
    const quiz = toQuiz(quizRow);
    if (assignedGrades.get(quiz.id) !== quiz.grade) {
      throw new ApiError("Bộ đề chưa được gán cho niên khóa này.", 403);
    }
    const settings = settingsFromRows(settingsResult.data ?? []);
    if (
      !settings.enabledGrades.includes(quiz.grade) ||
      !settings.gradeSubjects[quiz.grade]?.[quiz.subject]
    ) {
      throw new ApiError("Nội dung này hiện đang tạm đóng.", 403);
    }

    const questionIds = body.questionIds as string[];
    const questions = quiz.questions.filter((question) =>
      questionIds.includes(question.id),
    );
    if (
      questionIds.length === 0 ||
      questions.length !== questionIds.length ||
      new Set(questionIds).size !== questionIds.length
    ) {
      throw new ApiError("Danh sách câu hỏi cần làm không hợp lệ.", 400);
    }
    const answers = body.answersSnapshot as Record<string, unknown>;
    if (
      Object.entries(answers).some(
        ([id, answer]) =>
          !questionIds.includes(id) ||
          typeof answer !== "string" ||
          answer.length > 500,
      )
    ) {
      throw new ApiError("Đáp án gửi lên không hợp lệ.", 400);
    }

    const wrongQuestionIds = questions
      .filter(
        (question) =>
          !isCorrectQuizAnswer(
            question,
            answers[question.id] as string | undefined,
          ),
      )
      .map((question) => question.id);
    const score = questions.length - wrongQuestionIds.length;
    const accuracyPct = accuracyOf(score, questions.length);
    const starsEarned = starsForAccuracy(accuracyPct);
    const { data, error } = await db.rpc("record_quiz_attempt", {
      p_user_id: user.id,
      p_quiz_id: quiz.id,
      p_grade: quiz.grade,
      p_subject: quiz.subject,
      p_score: score,
      p_total_questions: questions.length,
      p_accuracy_pct: accuracyPct,
      p_stars_earned: starsEarned,
      p_duration_seconds: Math.floor(body.durationSeconds),
      p_wrong_question_ids: wrongQuestionIds,
      p_answers_snapshot: answers,
      p_academic_year_id: studentContext?.academicYear.id ?? null,
      p_class_section_id: studentContext?.classSection.id ?? null,
      p_enrollment_id: studentContext?.enrollment.id ?? null,
      p_submission_id: body.submissionId,
    });
    if (error) {
      if (
        error.code === "P0001" &&
        error.message.includes("Submission ID already used for a different quiz")
      ) {
        throw new ApiError(
          "Mã gửi kết quả này đã được dùng cho một bộ đề khác.",
          409,
        );
      }
      throw new Error(`Không thể lưu kết quả vào cơ sở dữ liệu: ${error.message}`);
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error("Cơ sở dữ liệu không trả về kết quả đã lưu.");
    await syncCompletedAttempt(db, user.id, quiz.id);
    return Response.json({ attempt: toAttempt(row) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
