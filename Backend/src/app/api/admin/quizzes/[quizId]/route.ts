import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { currentAcademicYear } from "@/lib/server/academic-years";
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
    const { data: existing, error: existingError } = await db
      .from("quizzes")
      .select("*")
      .eq("id", quizId)
      .maybeSingle();
    if (existingError) {
      throw new Error(`Không thể tải bộ đề: ${existingError.message}`);
    }
    if (!existing) throw new ApiError("Không tìm thấy bộ đề.", 404);

    const { data: attempt, error: attemptError } = await db
      .from("quiz_attempts")
      .select("id")
      .eq("quiz_id", quizId)
      .limit(1)
      .maybeSingle();
    if (attemptError) {
      throw new Error(`Không thể kiểm tra lịch sử đề: ${attemptError.message}`);
    }

    const questionRows = questions.map(questionToDatabase);
    if (!attempt) {
      const { data, error } = await db
        .from("quizzes")
        .update({
          title: body.title.trim(),
          topic: body.topic.trim(),
          description:
            typeof body.description === "string" && body.description.trim()
              ? body.description.trim()
              : null,
          questions: questionRows,
          question_count: questions.length,
        })
        .eq("id", quizId)
        .select("*")
        .maybeSingle();
      if (error) throw new Error(`Không thể cập nhật bộ đề: ${error.message}`);
      if (!data) throw new ApiError("Không tìm thấy bộ đề.", 404);
      return Response.json({ quiz: toQuiz(data) });
    }

    const bankId =
      typeof existing.bank_id === "string" ? existing.bank_id : quizId;
    const currentVersion =
      typeof existing.version === "number" ? existing.version : 1;
    let version = currentVersion + 1;
    let nextId = `${bankId}-v${version}`;
    while (true) {
      const { data: collision, error: collisionError } = await db
        .from("quizzes")
        .select("id")
        .eq("id", nextId)
        .maybeSingle();
      if (collisionError) throw new Error(collisionError.message);
      if (!collision) break;
      version += 1;
      nextId = `${bankId}-v${version}`;
    }

    const { data: nextVersionRow, error: insertError } = await db
      .from("quizzes")
      .insert({
        id: nextId,
        bank_id: bankId,
        version,
        grade: existing.grade,
        subject: existing.subject,
        topic: body.topic.trim(),
        title: body.title.trim(),
        description:
          typeof body.description === "string" && body.description.trim()
            ? body.description.trim()
            : null,
        questions: questionRows,
        question_count: questions.length,
        sort_order: existing.sort_order,
        is_published: true,
        created_by: staff.id,
      })
      .select("*")
      .single();
    if (insertError) {
      throw new Error(`Không thể tạo phiên bản đề mới: ${insertError.message}`);
    }

    const currentYear = await currentAcademicYear(db);
    if (currentYear) {
      const assignmentResult = await db
        .from("quiz_assignments")
        .update({ quiz_id: nextId })
        .eq("academic_year_id", currentYear.id)
        .eq("quiz_id", quizId);
      if (assignmentResult.error) {
        throw new Error(
          `Không thể chuyển gán đề sang phiên bản mới: ${assignmentResult.error.message}`,
        );
      }
    }

    return Response.json({ quiz: toQuiz(nextVersionRow) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ quizId: string }> },
) {
  try {
    await staffUser();
    const { quizId } = await context.params;
    const db = getSupabase();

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
