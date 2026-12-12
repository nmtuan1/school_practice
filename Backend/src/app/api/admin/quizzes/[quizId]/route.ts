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
    await staffUser();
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
    const { data, error } = await getSupabase()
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
