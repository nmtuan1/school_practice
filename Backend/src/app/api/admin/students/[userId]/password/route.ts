import { randomInt } from "node:crypto";
import { hash } from "bcryptjs";
import { ApiError, errorResponse, staffUser } from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

export async function POST(
  _request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    await staffUser();
    const { userId } = await context.params;
    const temporaryPassword = `hv${randomInt(1000, 10000)}`;
    const { data, error } = await getSupabase()
      .from("users")
      .update({
        password_hash: await hash(temporaryPassword, 12),
        must_change_password: true,
        password_changed_at: new Date().toISOString(),
      })
      .eq("id", userId)
      .eq("role", "student")
      .select("id")
      .maybeSingle();
    if (error) throw new Error(`Không thể đặt lại mật khẩu: ${error.message}`);
    if (!data) throw new ApiError("Không tìm thấy tài khoản học sinh.", 404);
    return Response.json({ temporaryPassword });
  } catch (error) {
    return errorResponse(error);
  }
}
