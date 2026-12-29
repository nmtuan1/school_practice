import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";
import { assertTeacherClassAccess } from "@/lib/server/teacher-scope";

function toAssignment(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    academicYearId: String(row.academic_year_id),
    quizId: String(row.quiz_id),
    grade: Number(row.grade),
    classSectionId: row.class_section_id
      ? String(row.class_section_id)
      : null,
    isPublished: Boolean(row.is_published),
    availableFrom: row.available_from ? String(row.available_from) : null,
    availableUntil: row.available_until ? String(row.available_until) : null,
  };
}

export async function POST(request: Request) {
  try {
    const staff = await staffUser();
    const body = await readJson(request);
    if (
      typeof body.academicYearId !== "string" ||
      typeof body.quizId !== "string" ||
      typeof body.grade !== "number" ||
      !Number.isInteger(body.grade) ||
      body.grade < 1 ||
      body.grade > 12 ||
      (body.classSectionId !== undefined &&
        body.classSectionId !== null &&
        typeof body.classSectionId !== "string")
    ) {
      throw new ApiError("Thông tin gán đề chưa hợp lệ.", 400);
    }

    const db = getSupabase();
    const { data: quiz, error: quizError } = await db
      .from("quizzes")
      .select("id, grade, created_by")
      .eq("id", body.quizId)
      .maybeSingle();
    if (quizError) throw new Error(quizError.message);
    if (!quiz) throw new ApiError("Không tìm thấy bộ đề.", 404);
    if (staff.role === "teacher") {
      if (quiz.created_by !== staff.id) {
        throw new ApiError("Chỉ có thể gán bộ đề do bạn sở hữu.", 403);
      }
      if (!body.classSectionId) {
        throw new ApiError("Giáo viên chỉ được gán đề cho lớp được phân công.", 403);
      }
      await assertTeacherClassAccess(
        db,
        staff,
        body.classSectionId,
        body.academicYearId,
      );
    }
    if (Number(quiz.grade) !== body.grade) {
      throw new ApiError("Bộ đề không thuộc khối lớp đã chọn.", 400);
    }

    if (body.classSectionId) {
      const { data: section, error: sectionError } = await db
        .from("class_sections")
        .select("id")
        .eq("id", body.classSectionId)
        .eq("academic_year_id", body.academicYearId)
        .eq("grade", body.grade)
        .maybeSingle();
      if (sectionError) throw new Error(sectionError.message);
      if (!section) {
        throw new ApiError("Lớp học không thuộc niên khóa hoặc khối đã chọn.", 400);
      }
    }

    const availableFrom =
      typeof body.availableFrom === "string" ? body.availableFrom : null;
    const availableUntil =
      typeof body.availableUntil === "string" ? body.availableUntil : null;
    if (
      (availableFrom && Number.isNaN(Date.parse(availableFrom))) ||
      (availableUntil && Number.isNaN(Date.parse(availableUntil))) ||
      (availableFrom &&
        availableUntil &&
        Date.parse(availableUntil) <= Date.parse(availableFrom))
    ) {
      throw new ApiError("Khoảng thời gian phát hành chưa hợp lệ.", 400);
    }

    const { data, error } = await db
      .from("quiz_assignments")
      .upsert(
        {
          academic_year_id: body.academicYearId,
          quiz_id: body.quizId,
          grade: body.grade,
          class_section_id: body.classSectionId ?? null,
          is_published: body.isPublished !== false,
          available_from: availableFrom,
          available_until: availableUntil,
        },
        {
          onConflict:
            "academic_year_id,quiz_id,grade,class_section_id",
        },
      )
      .select("*")
      .single();
    if (error) throw new Error(`Không thể gán đề: ${error.message}`);

    return Response.json({ assignment: toAssignment(data) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
