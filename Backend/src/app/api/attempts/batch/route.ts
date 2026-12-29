import {
  ApiError,
  currentUser,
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

interface BatchAttemptDraft {
  submissionId: string;
  quizId: string;
  questionIds: string[];
  answersSnapshot: Record<string, string>;
  durationSeconds: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function throwAttemptRpcError(error: { code?: string; message: string }): never {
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

function parseBatchAttemptDrafts(value: unknown): BatchAttemptDraft[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ApiError("Không có kết quả làm bài để lưu.", 400);
  }

  const drafts = value.map((item): BatchAttemptDraft => {
    if (
      !isRecord(item) ||
      typeof item.submissionId !== "string" ||
      !UUID_PATTERN.test(item.submissionId) ||
      typeof item.quizId !== "string" ||
      !item.quizId.trim() ||
      !Array.isArray(item.questionIds) ||
      item.questionIds.length === 0 ||
      !item.questionIds.every(
        (id) => typeof id === "string" && id.length > 0,
      ) ||
      new Set(item.questionIds).size !== item.questionIds.length ||
      !isRecord(item.answersSnapshot) ||
      typeof item.durationSeconds !== "number" ||
      !Number.isFinite(item.durationSeconds) ||
      item.durationSeconds < 0 ||
      item.durationSeconds > 86400
    ) {
      throw new ApiError("Thông tin kết quả làm bài không hợp lệ.", 400);
    }

    const answersSnapshot: Record<string, string> = {};
    for (const [questionId, answer] of Object.entries(item.answersSnapshot)) {
      if (
        !item.questionIds.includes(questionId) ||
        typeof answer !== "string" ||
        answer.length > 500
      ) {
        throw new ApiError("Thông tin kết quả làm bài không hợp lệ.", 400);
      }
      answersSnapshot[questionId] = answer;
    }

    return {
      submissionId: item.submissionId.toLowerCase(),
      quizId: item.quizId,
      questionIds: item.questionIds,
      answersSnapshot,
      durationSeconds: item.durationSeconds,
    };
  });

  if (new Set(drafts.map((draft) => draft.quizId)).size !== drafts.length) {
    throw new ApiError("Danh sách bộ đề làm bài bị trùng.", 400);
  }
  if (
    new Set(drafts.map((draft) => draft.submissionId)).size !== drafts.length
  ) {
    throw new ApiError("Mã gửi kết quả trong lô không được trùng nhau.", 400);
  }
  return drafts;
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới có thể lưu kết quả làm bài.", 403);
    }

    const body = await readJson(request);
    if (!isRecord(body)) {
      throw new ApiError("Thông tin kết quả làm bài không hợp lệ.", 400);
    }
    const drafts = parseBatchAttemptDrafts(body.attempts);
    const db = getSupabase();
    const studentContext = await requireStudentAcademicContext(db, user.id);
    const assignedGrades = await assignedQuizGrades(db, studentContext);
    const quizIds = drafts.map((draft) => draft.quizId);
    const [quizResult, settingsResult] = await Promise.all([
      db
        .from("quizzes")
        .select("*")
        .in("id", quizIds)
        .eq("is_published", true),
      db.from("app_settings").select("key, value"),
    ]);
    if (quizResult.error) throw new Error(quizResult.error.message);
    if (settingsResult.error) throw new Error(settingsResult.error.message);

    const quizzes = new Map(
      (quizResult.data ?? []).map((row) => {
        const quiz = toQuiz(row);
        return [quiz.id, quiz] as const;
      }),
    );
    const settings = settingsFromRows(settingsResult.data ?? []);
    const attempts = drafts.map((draft) => {
      const quiz = quizzes.get(draft.quizId);
      if (!quiz) {
        throw new ApiError("Không tìm thấy một trong các bộ đề đã phát hành.", 404);
      }
      if (assignedGrades.get(quiz.id) !== quiz.grade) {
        throw new ApiError("Một trong các bộ đề chưa được gán cho niên khóa này.", 403);
      }
      if (
        !settings.enabledGrades.includes(quiz.grade) ||
        !settings.gradeSubjects[quiz.grade]?.[quiz.subject]
      ) {
        throw new ApiError("Nội dung này hiện đang tạm đóng.", 403);
      }

      const questionIds = new Set(draft.questionIds);
      const questions = quiz.questions.filter((question) =>
        questionIds.has(question.id),
      );
      if (questions.length !== draft.questionIds.length) {
        throw new ApiError("Danh sách câu hỏi cần làm không hợp lệ.", 400);
      }

      const wrongQuestionIds = questions
        .filter(
          (question) =>
            !isCorrectQuizAnswer(
              question,
              draft.answersSnapshot[question.id],
            ),
        )
        .map((question) => question.id);
      const score = questions.length - wrongQuestionIds.length;
      const accuracyPct = accuracyOf(score, questions.length);

      return {
        submissionId: draft.submissionId,
        quiz,
        questionCount: questions.length,
        score,
        accuracyPct,
        starsEarned: starsForAccuracy(accuracyPct),
        durationSeconds: Math.floor(draft.durationSeconds),
        wrongQuestionIds,
        answersSnapshot: draft.answersSnapshot,
      };
    });

    const rpcAttempts = attempts.map((attempt) => ({
      submission_id: attempt.submissionId,
      quiz_id: attempt.quiz.id,
      grade: attempt.quiz.grade,
      subject: attempt.quiz.subject,
      score: attempt.score,
      total_questions: attempt.questionCount,
      accuracy_pct: attempt.accuracyPct,
      stars_earned: attempt.starsEarned,
      duration_seconds: attempt.durationSeconds,
      wrong_question_ids: attempt.wrongQuestionIds,
      answers_snapshot: attempt.answersSnapshot,
      academic_year_id: studentContext?.academicYear.id ?? null,
      class_section_id: studentContext?.classSection.id ?? null,
      enrollment_id: studentContext?.enrollment.id ?? null,
    }));
    const batchResult = await db.rpc("record_quiz_attempt_batch", {
      p_user_id: user.id,
      p_attempts: rpcAttempts,
    });
    let rows = Array.isArray(batchResult.data)
      ? batchResult.data
      : batchResult.data
        ? [batchResult.data]
        : [];

    if (
      batchResult.error?.code === "PGRST202" ||
      batchResult.error?.code === "42883"
    ) {
      console.warn(
        "RPC record_quiz_attempt_batch chưa được triển khai; đang lưu từng kết quả qua RPC đơn.",
        batchResult.error.message,
      );
      rows = [];
      for (const attempt of rpcAttempts) {
        const result = await db.rpc("record_quiz_attempt", {
          p_user_id: user.id,
          p_quiz_id: attempt.quiz_id,
          p_grade: attempt.grade,
          p_subject: attempt.subject,
          p_score: attempt.score,
          p_total_questions: attempt.total_questions,
          p_accuracy_pct: attempt.accuracy_pct,
          p_stars_earned: attempt.stars_earned,
          p_duration_seconds: attempt.duration_seconds,
          p_wrong_question_ids: attempt.wrong_question_ids,
          p_answers_snapshot: attempt.answers_snapshot,
          p_academic_year_id: attempt.academic_year_id,
          p_class_section_id: attempt.class_section_id,
          p_enrollment_id: attempt.enrollment_id,
          p_submission_id: attempt.submission_id,
        });
        if (result.error) {
          throwAttemptRpcError(result.error);
        }
        const row = Array.isArray(result.data) ? result.data[0] : result.data;
        if (!row) {
          throw new Error("Cơ sở dữ liệu không trả về kết quả đã lưu.");
        }
        rows.push(row);
      }
    } else if (batchResult.error) {
      throwAttemptRpcError(batchResult.error);
    }

    if (rows.length !== attempts.length) {
      throw new Error("Cơ sở dữ liệu không trả về đủ kết quả đã lưu.");
    }

    const now = new Date().toISOString();
    const [trackingResult, reminderResult] = await Promise.all([
      db.from("quiz_tracking_sessions").upsert(
        attempts.map(({ quiz }) => ({
          user_id: user.id,
          quiz_id: quiz.id,
          status: "completed",
          started_at: now,
          last_seen_at: now,
          completed_at: now,
        })),
        { onConflict: "user_id,quiz_id" },
      ),
      db
        .from("quiz_reminders")
        .update({ dismissed_at: now })
        .eq("student_id", user.id)
        .in("quiz_id", quizIds)
        .is("dismissed_at", null),
    ]);
    if (trackingResult.error) {
      console.error(
        "Không thể cập nhật các phiên theo dõi sau khi lưu kết quả:",
        trackingResult.error,
      );
    }
    if (reminderResult.error) {
      console.error(
        "Không thể xác nhận các lời nhắc sau khi lưu kết quả:",
        reminderResult.error,
      );
    }

    return Response.json(
      { attempts: rows.map((row) => toAttempt(row)) },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
