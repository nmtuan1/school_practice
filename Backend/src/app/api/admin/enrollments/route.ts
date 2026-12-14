import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

export async function POST(request: Request) {
  try {
    await staffUser();
    const body = await readJson(request);
    if (
      typeof body.academicYearId !== "string" ||
      typeof body.studentId !== "string" ||
      typeof body.grade !== "number" ||
      !Number.isInteger(body.grade) ||
      body.grade < 1 ||
      body.grade > 12 ||
      typeof body.className !== "string" ||
      !body.className.trim()
    ) {
      throw new ApiError("Thông tin ghi danh chưa hợp lệ.", 400);
    }

    const db = getSupabase();
    const { data: student, error: studentError } = await db
      .from("users")
      .select("id, role")
      .eq("id", body.studentId)
      .maybeSingle();
    if (studentError) throw new Error(studentError.message);
    if (!student || student.role !== "student") {
      throw new ApiError("Không tìm thấy học sinh.", 404);
    }

    const { data: section, error: sectionError } = await db
      .from("class_sections")
      .upsert(
        {
          academic_year_id: body.academicYearId,
          grade: body.grade,
          class_name: body.className.trim(),
        },
        { onConflict: "academic_year_id,grade,class_name" },
      )
      .select("id, academic_year_id, grade, class_name")
      .single();
    if (sectionError) {
      throw new Error(`Không thể tạo lớp học: ${sectionError.message}`);
    }

    const { data: enrollment, error: enrollmentError } = await db
      .from("student_enrollments")
      .upsert(
        {
          user_id: body.studentId,
          academic_year_id: body.academicYearId,
          class_section_id: section.id,
          grade: body.grade,
        },
        { onConflict: "user_id,academic_year_id" },
      )
      .select("id, user_id, academic_year_id, class_section_id, grade")
      .single();
    if (enrollmentError) {
      throw new Error(`Không thể ghi danh học sinh: ${enrollmentError.message}`);
    }

    return Response.json(
      {
        enrollment: {
          id: String(enrollment.id),
          userId: String(enrollment.user_id),
          academicYearId: String(enrollment.academic_year_id),
          classSectionId: String(enrollment.class_section_id),
          grade: Number(enrollment.grade),
        },
        classSection: {
          id: String(section.id),
          academicYearId: String(section.academic_year_id),
          grade: Number(section.grade),
          className: String(section.class_name),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
