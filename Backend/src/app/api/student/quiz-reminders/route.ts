import {
  ApiError,
  currentUser,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới có thể xác nhận lời nhắc.", 403);
    }
    const body = await readJson(request);
    const reminderId =
      typeof body.reminderId === "string" ? body.reminderId.trim() : "";
    if (!UUID_PATTERN.test(reminderId)) {
      throw new ApiError("Mã lời nhắc không hợp lệ.", 400);
    }

    const db = getSupabase();
    const { data, error } = await db
      .from("quiz_reminders")
      .update({ dismissed_at: new Date().toISOString() })
      .eq("id", reminderId)
      .eq("student_id", user.id)
      .is("dismissed_at", null)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new ApiError("Không tìm thấy lời nhắc.", 404);

    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
