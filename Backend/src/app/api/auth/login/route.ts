import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import {
  ApiError,
  createSession,
  errorResponse,
  readJson,
  SESSION_COOKIE,
  toUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

export async function POST(request: Request) {
  try {
    const body = (await readJson(request)) as {
      username?: unknown;
      password?: unknown;
      remember?: unknown;
    };
    if (
      typeof body.username !== "string" ||
      typeof body.password !== "string" ||
      body.username.length > 50 ||
      body.password.length > 256
    ) {
      throw new ApiError("Vui lòng nhập tên đăng nhập và mật khẩu.", 400);
    }

    const username = body.username.trim().toLowerCase();
    const { data, error } = await getSupabase()
      .from("users")
      .select(
        "id, username, password_hash, full_name, avatar_icon, grade, class_name, role, total_stars, is_active, must_change_password, last_login_at, created_at",
      )
      .eq("username", username)
      .maybeSingle();

    if (error) throw new Error(`Không thể truy vấn tài khoản: ${error.message}`);
    if (
      !data ||
      !data.is_active ||
      !(await compare(body.password, data.password_hash))
    ) {
      throw new ApiError("Tên đăng nhập hoặc mật khẩu chưa đúng.", 401);
    }

    const { error: updateError } = await getSupabase()
      .from("users")
      .update({ last_login_at: new Date().toISOString() })
      .eq("id", data.id);
    if (updateError) {
      throw new Error(`Không thể ghi nhận đăng nhập: ${updateError.message}`);
    }

    const { token, maxAge } = createSession(
      data.id,
      body.remember !== false,
    );
    const response = NextResponse.json({ user: toUser(data) });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge,
    });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
