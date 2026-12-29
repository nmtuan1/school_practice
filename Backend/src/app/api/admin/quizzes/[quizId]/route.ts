import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { questionToDatabase, toQuiz } from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import { validateQuizQuestions } from "@/lib/server/quiz-validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ quizId: string }> },
) {
  try {
    const staff = await staffUser();
    const { quizId } = await context.params;
    const body = await readJson(request);
    if (
      typeof body.title !== "string" ||
      body.title.trim().length < 5 ||
      typeof body.topic !== "string" ||
      !body.topic.trim() ||
      (body.description !== undefined &&
        body.description !== null &&
        typeof body.description !== "string")
    ) {
      throw new ApiError("Thông tin bộ đề chưa hợp lệ.", 400);
    }

    const questions = validateQuizQuestions(body.questions);
    const db = getSupabase();
    const { data: existingQuiz, error: existingQuizError } = await db
      .from("quizzes")
      .select("id, created_by")
      .eq("id", quizId)
      .maybeSingle();
    if (existingQuizError) throw new Error(existingQuizError.message);
    if (!existingQuiz) throw new ApiError("Không tìm thấy bộ đề.", 404);
    if (staff.role === "teacher" && existingQuiz.created_by !== staff.id) {
      throw new ApiError("Bạn không sở hữu bộ đề này.", 403);
    }
    const { data, error } = await db
      .from("quizzes")
      .update({
        title: body.title.trim(),
        topic: body.topic.trim(),
        description:
          typeof body.description === "string" && body.description.trim()
            ? body.description.trim()
            : null,
        questions: questions.map(questionToDatabase),
        question_count: questions.length,
      })
      .eq("id", quizId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(`Không thể cập nhật bộ đề: ${error.message}`);
    if (!data) throw new ApiError("Không tìm thấy bộ đề.", 404);

    return Response.json({ quiz: toQuiz(data) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ quizId: string }> },
) {
  try {
    const staff = await staffUser();
    const { quizId } = await context.params;
    const db = getSupabase();
    const { data: existingQuiz, error: existingQuizError } = await db
      .from("quizzes")
      .select("id, created_by")
      .eq("id", quizId)
      .maybeSingle();
    if (existingQuizError) throw new Error(existingQuizError.message);
    if (!existingQuiz) throw new ApiError("Không tìm thấy bộ đề.", 404);
    if (staff.role === "teacher" && existingQuiz.created_by !== staff.id) {
      throw new ApiError("Bạn không sở hữu bộ đề này.", 403);
    }

    const { data: attempt, error: attemptError } = await db
      .from("quiz_attempts")
      .select("id")
      .eq("quiz_id", quizId)
      .limit(1)
      .maybeSingle();
    if (attemptError) {
      throw new Error(
        `Không thể kiểm tra lượt làm bài: ${attemptError.message}`,
      );
    }
    if (attempt) {
      throw new ApiError(
        "Không thể xóa bộ đề đã có học sinh làm. Hãy giữ lại để bảo toàn lịch sử học tập.",
        409,
      );
    }

    const { data, error } = await db
      .from("quizzes")
      .delete()
      .eq("id", quizId)
      .select("id")
      .maybeSingle();
    if (error) {
      if (error.code === "23503") {
        throw new ApiError(
          "Không thể xóa bộ đề đã có dữ liệu liên quan.",
          409,
        );
      }
      throw new Error(`Không thể xóa bộ đề: ${error.message}`);
    }
    if (!data) throw new ApiError("Không tìm thấy bộ đề.", 404);

    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
