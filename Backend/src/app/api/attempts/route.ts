import {
  currentUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import {
  assignedQuizIds,
  resolveStudentAcademicContext,
} from "@/lib/server/academic-years";
import { settingsFromRows, toAttempt, toQuiz } from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import { accuracyOf, starsForAccuracy } from "@/lib/scoring";

function isCorrectAnswer(
  question: ReturnType<typeof toQuiz>["questions"][number],
  answer: string | undefined,
): boolean {
  if (answer === undefined) return false;
  if (question.type === "matching") {
    let matches: unknown;
    try {
      matches = JSON.parse(answer);
    } catch {
      return false;
    }
    if (
      typeof matches !== "object" ||
      matches === null ||
      Array.isArray(matches)
    ) {
      return false;
    }
    const selected = matches as Record<string, unknown>;
    return (
      Object.keys(selected).length === question.pairs.length &&
      question.pairs.every((pair) => selected[pair.left] === pair.right)
    );
  }
  if (question.type === "multiple_choice") {
    const option = question.options.find(
      (item) => item.label.trim().toLowerCase() === answer.trim().toLowerCase(),
    );
    return option?.id === question.correctOptionId;
  }
  if (question.type === "true_false") {
    const normalised = answer.trim().toLowerCase();
    return question.correct
      ? normalised === "đúng" || normalised === "true"
      : normalised === "sai" || normalised === "false";
  }
  return (
    question.correctAnswer.trim().toLowerCase() === answer.trim().toLowerCase()
  );
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới có thể lưu kết quả làm bài.", 403);
    }
    const body = (await readJson(request)) as {
      quizId?: unknown;
      questionIds?: unknown;
      answersSnapshot?: unknown;
      durationSeconds?: unknown;
    };
    if (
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
    const studentContext = await resolveStudentAcademicContext(db, user.id);
    const currentGrade = studentContext?.classSection.grade ?? user.grade;
    const assignedIds = studentContext
      ? await assignedQuizIds(db, studentContext)
      : null;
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
    if (quiz.grade !== currentGrade) {
      throw new ApiError("Bộ đề này không thuộc khối lớp của tài khoản.", 403);
    }
    if (assignedIds !== null && !assignedIds.includes(quiz.id)) {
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
          !isCorrectAnswer(question, answers[question.id] as string | undefined),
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
    });
    if (error) {
      throw new Error(`Không thể lưu kết quả vào cơ sở dữ liệu: ${error.message}`);
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error("Cơ sở dữ liệu không trả về kết quả đã lưu.");
    const trackingResult = await db.from("quiz_tracking_sessions").upsert(
      {
        user_id: user.id,
        quiz_id: quiz.id,
        status: "completed",
        started_at: new Date().toISOString(),
        last_seen_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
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
      .update({ dismissed_at: new Date().toISOString() })
      .eq("student_id", user.id)
      .eq("quiz_id", quiz.id)
      .is("dismissed_at", null);
    if (reminderResult.error) {
      console.error(
        "Không thể xác nhận lời nhắc sau khi lưu kết quả:",
        reminderResult.error,
      );
    }
    return Response.json({ attempt: toAttempt(row) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
