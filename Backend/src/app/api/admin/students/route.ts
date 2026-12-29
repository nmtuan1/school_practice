import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import {
  adminUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

export async function POST(request: Request) {
  try {
    await adminUser();
    const body = (await readJson(request)) as {
      fullName?: unknown;
      username?: unknown;
      className?: unknown;
      grade?: unknown;
      avatarIcon?: unknown;
      academicYearId?: unknown;
    };
    if (
      typeof body.fullName !== "string" ||
      body.fullName.trim().length < 2 ||
      body.fullName.length > 120 ||
      typeof body.username !== "string" ||
      !/^[a-z0-9._-]{3,50}$/i.test(body.username.trim()) ||
      typeof body.className !== "string" ||
      body.className.trim().length > 30 ||
      typeof body.grade !== "number" ||
      !Number.isInteger(body.grade) ||
      body.grade < 1 ||
      body.grade > 12 ||
      typeof body.avatarIcon !== "string" ||
      !["🦁", "🐰", "🐼", "🦊", "🐯", "🐸"].includes(body.avatarIcon) ||
      typeof body.academicYearId !== "string" ||
      !body.academicYearId.trim()
    ) {
      throw new ApiError("Thông tin học sinh chưa hợp lệ.", 400);
    }

    const temporaryPassword = randomBytes(12).toString("hex");
    const { error } = await getSupabase().rpc(
      "create_student_with_enrollment",
      {
        p_username: body.username.trim().toLowerCase(),
        p_password_hash: await hash(temporaryPassword, 12),
        p_full_name: body.fullName.trim(),
        p_avatar_icon: body.avatarIcon,
        p_grade: body.grade,
        p_class_name: body.className.trim() || `${body.grade}A`,
        p_academic_year_id: body.academicYearId.trim(),
      },
    );
    if (error?.code === "23505") {
      throw new ApiError("Tên đăng nhập này đã được dùng.", 409);
    }
    if (error) throw new Error(`Không thể thêm học sinh: ${error.message}`);
    return Response.json({ temporaryPassword }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
