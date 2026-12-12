import { hash } from "bcryptjs";
import {
  staffUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

export async function POST(request: Request) {
  try {
    await staffUser();
    const body = (await readJson(request)) as {
      fullName?: unknown;
      username?: unknown;
      className?: unknown;
      grade?: unknown;
      avatarIcon?: unknown;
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
      !["🦁", "🐰", "🐼", "🦊", "🐯", "🐸"].includes(body.avatarIcon)
    ) {
      throw new ApiError("Thông tin học sinh chưa hợp lệ.", 400);
    }

    const { error } = await getSupabase().from("users").insert({
      username: body.username.trim().toLowerCase(),
      password_hash: await hash("123456", 12),
      full_name: body.fullName.trim(),
      avatar_icon: body.avatarIcon,
      grade: body.grade,
      class_name: body.className.trim() || `${body.grade}A`,
      role: "student",
      must_change_password: true,
    });
    if (error?.code === "23505") {
      throw new ApiError("Tên đăng nhập này đã được dùng.", 409);
    }
    if (error) throw new Error(`Không thể thêm học sinh: ${error.message}`);
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
