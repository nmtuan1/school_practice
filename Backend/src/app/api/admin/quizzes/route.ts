import {
  staffUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import {
  questionToDatabase,
  questionFromDatabase,
  toQuiz,
} from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import { isAllowedQuizImageUrl } from "@/lib/server/quiz-images";
import { slugify } from "@/lib/scoring";
import { SUBJECT_CODES } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const staff = await staffUser();
    const body = (await readJson(request)) as {
      grade?: unknown;
      subject?: unknown;
      topic?: unknown;
      title?: unknown;
      description?: unknown;
      questions?: unknown;
    };
    if (
      typeof body.grade !== "number" ||
      !Number.isInteger(body.grade) ||
      body.grade < 1 ||
      body.grade > 12 ||
      typeof body.subject !== "string" ||
      !SUBJECT_CODES.includes(body.subject as (typeof SUBJECT_CODES)[number]) ||
      typeof body.topic !== "string" ||
      !body.topic.trim() ||
      typeof body.title !== "string" ||
      body.title.trim().length < 5 ||
      !Array.isArray(body.questions) ||
      body.questions.length < 1 ||
      body.questions.length > 50
    ) {
      throw new ApiError("Thông tin bộ đề chưa hợp lệ.", 400);
    }

    const questions = body.questions.map(questionFromDatabase);
    const questionIds = questions.map((question) => question.id);
    if (
      questions.some(
        (question) =>
          question.prompt.trim().length < 5 ||
          question.explanation.length > 2000 ||
          (question.imageUrl !== undefined &&
            !isAllowedQuizImageUrl(question.imageUrl)),
      ) ||
      new Set(questionIds).size !== questionIds.length
    ) {
      throw new ApiError(
        "Danh sách câu hỏi hoặc đường dẫn ảnh chưa hợp lệ.",
        400,
      );
    }
    if (
      questions.some(
        (question) =>
          question.type === "multiple_choice" &&
          (question.options.length < 2 ||
            question.options.some((option) => !option.label.trim())),
      )
    ) {
      throw new ApiError("Mỗi câu trắc nghiệm cần ít nhất hai lựa chọn.", 400);
    }

    const baseId = `g${body.grade}_${body.subject}_${slugify(body.title) || "de-moi"}`;
    const db = getSupabase();
    const { data: existingRows, error: existingError } = await db
      .from("quizzes")
      .select("id")
      .like("id", `${baseId}%`);
    if (existingError) throw new Error(existingError.message);
    const existingIds = new Set((existingRows ?? []).map((row) => row.id));
    let id = baseId;
    let suffix = 2;
    while (existingIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }

    const { data: groupRows, error: groupError } = await db
      .from("quizzes")
      .select("sort_order")
      .eq("grade", body.grade)
      .eq("subject", body.subject);
    if (groupError) throw new Error(groupError.message);
    const sortOrder =
      (groupRows ?? []).reduce(
        (max, row) => Math.max(max, Number(row.sort_order)),
        0,
      ) + 1;

    const { data, error } = await db
      .from("quizzes")
      .insert({
        id,
        grade: body.grade,
        subject: body.subject,
        topic: body.topic.trim(),
        title: body.title.trim(),
        description:
          typeof body.description === "string" && body.description.trim()
            ? body.description.trim()
            : null,
        questions: questions.map(questionToDatabase),
        question_count: questions.length,
        sort_order: sortOrder,
        is_published: true,
        created_by: staff.id,
      })
      .select("*")
      .single();
    if (error) throw new Error(`Không thể tạo bộ đề: ${error.message}`);
    return Response.json({ quiz: toQuiz(data) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
