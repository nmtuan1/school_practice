import {
  staffUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import {
  assignQuizToAcademicYearGradeWide,
  currentAcademicYear,
} from "@/lib/server/academic-years";
import {
  questionToDatabase,
  toQuiz,
} from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import { validateQuizQuestions } from "@/lib/server/quiz-validation";
import { slugify } from "@/lib/scoring";
import { SUBJECT_CODES } from "@/lib/types";
import { teacherClassAssignments } from "@/lib/server/teacher-scope";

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
      !Array.isArray(body.questions)
    ) {
      throw new ApiError("Thông tin bộ đề chưa hợp lệ.", 400);
    }

    const questions = validateQuizQuestions(body.questions);

    const baseId = `g${body.grade}_${body.subject}_${slugify(body.title) || "de-moi"}`;
    const db = getSupabase();
    const academicYear = await currentAcademicYear(db);
    const teacherSections =
      staff.role === "teacher"
        ? await teacherClassAssignments(db, staff.id, academicYear?.id)
        : [];
    const matchingTeacherSections = teacherSections.filter(
      (section) => section.grade === body.grade,
    );
    if (
      staff.role === "teacher" &&
      (!academicYear || matchingTeacherSections.length === 0)
    ) {
      throw new ApiError(
        "Bạn chưa được phân công lớp thuộc khối này trong niên khóa hiện tại.",
        403,
      );
    }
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
        bank_id: id,
        version: 1,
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

    if (academicYear) {
      try {
        if (staff.role === "teacher") {
          const { error: assignmentError } = await db
            .from("quiz_assignments")
            .upsert(
              matchingTeacherSections.map((section) => ({
                academic_year_id: academicYear.id,
                quiz_id: id,
                grade: body.grade as number,
                class_section_id: section.classSectionId,
                is_published: true,
                available_from: null,
                available_until: null,
              })),
              {
                onConflict:
                  "academic_year_id,quiz_id,grade,class_section_id",
              },
            );
          if (assignmentError) throw new Error(assignmentError.message);
        } else {
          await assignQuizToAcademicYearGradeWide(
            db,
            academicYear.id,
            id,
            body.grade,
          );
        }
      } catch (assignmentError) {
        const rollback = await db
          .from("quizzes")
          .delete()
          .eq("id", id)
          .select("id")
          .maybeSingle();
        if (rollback.error || !rollback.data) {
          console.error(
            "Không thể hoàn tác bộ đề sau khi tự gán thất bại:",
            rollback.error,
          );
          throw new Error(
            `Không thể tự gán bộ đề cho niên khóa hiện tại (${assignmentError instanceof Error ? assignmentError.message : "lỗi không xác định"}); đồng thời không thể hoàn tác bộ đề đã tạo.`,
          );
        }
        throw new Error(
          `Không thể tự gán bộ đề cho niên khóa hiện tại (${assignmentError instanceof Error ? assignmentError.message : "lỗi không xác định"}). Bộ đề vừa tạo đã được hoàn tác.`,
        );
      }
    }

    return Response.json({ quiz: toQuiz(data) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
