import { hash, compare } from "bcryptjs";
import {
  currentUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import { settingsFromRows } from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";

const AVATARS = new Set(["🦁", "🐰", "🐼", "🦊", "🐯", "🐸"]);

export async function PATCH(request: Request) {
  try {
    const user = await currentUser();
    const body = (await readJson(request)) as { avatarIcon?: unknown };
    if (
      typeof body.avatarIcon !== "string" ||
      !AVATARS.has(body.avatarIcon)
    ) {
      throw new ApiError("Ảnh đại diện không hợp lệ.", 400);
    }

    const { error } = await getSupabase()
      .from("users")
      .update({ avatar_icon: body.avatarIcon })
      .eq("id", user.id);
    if (error) throw new Error(`Không thể cập nhật ảnh đại diện: ${error.message}`);
    return Response.json({ avatarIcon: body.avatarIcon });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await currentUser(true);
    const body = (await readJson(request)) as {
      currentPassword?: unknown;
      newPassword?: unknown;
    };
    if (
      typeof body.currentPassword !== "string" ||
      typeof body.newPassword !== "string" ||
      body.newPassword.length > 256
    ) {
      throw new ApiError("Vui lòng kiểm tra lại mật khẩu.", 400);
    }

    const db = getSupabase();
    const [{ data: account, error: accountError }, { data: settingRows, error: settingsError }] =
      await Promise.all([
        db.from("users").select("password_hash").eq("id", user.id).single(),
        db.from("app_settings").select("key, value"),
      ]);
    if (accountError) throw new Error(accountError.message);
    if (settingsError) throw new Error(settingsError.message);
    if (!(await compare(body.currentPassword, account.password_hash))) {
      throw new ApiError("Mật khẩu hiện tại chưa đúng.", 400);
    }
    const minLength = settingsFromRows(settingRows ?? []).quizPlayer.minPasswordLength;
    if (body.newPassword.length < minLength) {
      throw new ApiError(
        `Mật khẩu mới cần ít nhất ${minLength} ký tự.`,
        400,
      );
    }
    if (body.newPassword === body.currentPassword) {
      throw new ApiError("Mật khẩu mới cần khác mật khẩu hiện tại.", 400);
    }

    const { error } = await db
      .from("users")
      .update({
        password_hash: await hash(body.newPassword, 12),
        must_change_password: false,
        password_changed_at: new Date().toISOString(),
      })
      .eq("id", user.id);
    if (error) throw new Error(`Không thể đổi mật khẩu: ${error.message}`);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
