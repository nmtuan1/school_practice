import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

interface RolloverEntry {
  userId: string;
  grade: number;
  className: string;
}

export async function POST(request: Request) {
  try {
    await staffUser();
    const body = await readJson(request);
    if (
      typeof body.sourceAcademicYearId !== "string" ||
      typeof body.targetAcademicYearId !== "string" ||
      !Array.isArray(body.entries) ||
      body.entries.length === 0
    ) {
      throw new ApiError("Thông tin chuyển niên khóa chưa hợp lệ.", 400);
    }

    const entries: RolloverEntry[] = body.entries.map(
      (entry: unknown): RolloverEntry => {
        const record =
          typeof entry === "object" && entry !== null
            ? (entry as Record<string, unknown>)
            : null;
        if (
          !record ||
          typeof record.userId !== "string" ||
          typeof record.grade !== "number" ||
          !Number.isInteger(record.grade) ||
          record.grade < 1 ||
          record.grade > 12 ||
          typeof record.className !== "string" ||
          !record.className.trim()
        ) {
          throw new ApiError("Danh sách học sinh xác nhận chưa hợp lệ.", 400);
        }
        return {
          userId: record.userId,
          grade: record.grade,
          className: record.className.trim(),
        };
      },
    );

    const { data, error } = await getSupabase().rpc(
      "rollover_student_enrollments",
      {
        p_source_academic_year_id: body.sourceAcademicYearId,
        p_target_academic_year_id: body.targetAcademicYearId,
        p_entries: entries,
        p_update_user_grade: body.updateUserGrade !== false,
        p_set_target_current: body.setTargetCurrent !== false,
      },
    );
    if (error) {
      throw new Error(`Không thể chuyển niên khóa: ${error.message}`);
    }

    return Response.json({
      ok: true,
      updatedCount: Array.isArray(data) ? data.length : 0,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
