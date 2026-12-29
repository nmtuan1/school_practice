import {
  adminUser,
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";
import { teacherClassAssignments } from "@/lib/server/teacher-scope";

function toAcademicYear(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    code: String(row.code),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    isCurrent: Boolean(row.is_current),
  };
}

export async function GET() {
  try {
    const user = await staffUser();
    const db = getSupabase();
    const { data, error } = await db
      .from("academic_years")
      .select("id, code, start_date, end_date, is_current")
      .order("start_date", { ascending: false });
    if (error) throw new Error(error.message);
    const assignedYearIds =
      user.role === "teacher"
        ? new Set(
            (await teacherClassAssignments(db, user.id)).map(
              (assignment) => assignment.academicYearId,
            ),
          )
        : null;
    return Response.json({
      academicYears: (data ?? [])
        .filter(
          (row) => !assignedYearIds || assignedYearIds.has(String(row.id)),
        )
        .map((row) => toAcademicYear(row)),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await adminUser();
    const body = await readJson(request);
    if (
      typeof body.code !== "string" ||
      !/^\d{4}-\d{4}$/.test(body.code.trim()) ||
      typeof body.startDate !== "string" ||
      typeof body.endDate !== "string"
    ) {
      throw new ApiError("Thông tin niên khóa chưa hợp lệ.", 400);
    }

    const code = body.code.trim();
    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate <= startDate
    ) {
      throw new ApiError("Khoảng thời gian niên khóa chưa hợp lệ.", 400);
    }

    const isCurrent = body.isCurrent === true;
    const db = getSupabase();
    if (isCurrent) {
      const clearResult = await db
        .from("academic_years")
        .update({ is_current: false })
        .eq("is_current", true);
      if (clearResult.error) throw new Error(clearResult.error.message);
    }

    const { data, error } = await db
      .from("academic_years")
      .upsert(
        {
          code,
          start_date: body.startDate,
          end_date: body.endDate,
          is_current: isCurrent,
        },
        { onConflict: "code" },
      )
      .select("id, code, start_date, end_date, is_current")
      .single();
    if (error) throw new Error(`Không thể lưu niên khóa: ${error.message}`);

    if (isCurrent) {
      const settingResult = await db.from("app_settings").upsert({
        key: "current_academic_year",
        value: code,
      });
      if (settingResult.error) {
        throw new Error(
          `Không thể đặt niên khóa hiện tại: ${settingResult.error.message}`,
        );
      }
    }

    return Response.json({ academicYear: toAcademicYear(data) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
