import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import {
  adminUser,
  ApiError,
  errorResponse,
  readJson,
  toUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const AVATAR_OPTIONS = ["🦁", "🐰", "🐼", "🦊", "🐯", "🐸"];

export async function POST(request: Request) {
  try {
    await adminUser();
    const body = await readJson(request);
    const role = body.role;
    const teacherClassSectionIds = body.teacherClassSectionIds;
    if (
      typeof body.fullName !== "string" ||
      body.fullName.trim().length < 2 ||
      body.fullName.trim().length > 120 ||
      typeof body.username !== "string" ||
      !/^[a-z0-9._-]{3,50}$/i.test(body.username.trim()) ||
      (role !== "student" && role !== "teacher" && role !== "admin") ||
      typeof body.avatarIcon !== "string" ||
      !AVATAR_OPTIONS.includes(body.avatarIcon)
    ) {
      throw new ApiError("Thông tin tài khoản chưa hợp lệ.", 400);
    }

    const classSectionId =
      typeof body.classSectionId === "string" ? body.classSectionId : null;
    if (
      (role === "student" &&
        (!classSectionId || !UUID_PATTERN.test(classSectionId))) ||
      (role !== "student" && classSectionId !== null) ||
      (role === "teacher" &&
        (!Array.isArray(teacherClassSectionIds) ||
          teacherClassSectionIds.length === 0 ||
          new Set(teacherClassSectionIds).size !==
            teacherClassSectionIds.length ||
          teacherClassSectionIds.some(
            (id) => typeof id !== "string" || !UUID_PATTERN.test(id),
          ))) ||
      (role !== "teacher" &&
        teacherClassSectionIds !== undefined &&
        (!Array.isArray(teacherClassSectionIds) ||
          teacherClassSectionIds.length > 0))
    ) {
      throw new ApiError("Lớp hoặc phân công giáo viên chưa hợp lệ.", 400);
    }

    const temporaryPassword = randomBytes(12).toString("hex");
    const { data, error } = await getSupabase().rpc("create_managed_user", {
      p_username: body.username.trim().toLowerCase(),
      p_password_hash: await hash(temporaryPassword, 12),
      p_full_name: body.fullName.trim(),
      p_avatar_icon: body.avatarIcon,
      p_role: role,
      p_class_section_id: classSectionId,
      p_teacher_class_section_ids:
        role === "teacher" ? teacherClassSectionIds : [],
    });

    if (error?.code === "23505") {
      throw new ApiError("Tên đăng nhập này đã được sử dụng.", 409);
    }
    if (error?.code === "P0001") {
      throw new ApiError("Lớp được chọn không còn hợp lệ.", 400);
    }
    if (error) throw new Error(`Không thể tạo tài khoản: ${error.message}`);
    if (!data || typeof data !== "object") {
      throw new Error("Máy chủ không trả về tài khoản vừa tạo.");
    }

    return Response.json(
      { user: toUser(data as Record<string, unknown>), temporaryPassword },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
