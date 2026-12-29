import {
  ApiError,
  currentUser,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";
import { isMissingProgressColumnError } from "@/lib/server/quiz-tracking";

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới có thể cập nhật tiến độ.", 403);
    }
    const body = await readJson(request);
    const quizId = typeof body.quizId === "string" ? body.quizId.trim() : "";
    const action = body.action;
    const progressPct =
      typeof body.progressPct === "number" &&
      Number.isFinite(body.progressPct)
        ? Math.max(0, Math.min(100, Math.round(body.progressPct)))
        : 0;
    if (
      !quizId ||
      (action !== "start" && action !== "heartbeat")
    ) {
      throw new ApiError("Thông tin phiên làm bài không hợp lệ.", 400);
    }

    const db = getSupabase();
    const { data: quiz, error: quizError } = await db
      .from("quizzes")
      .select("id, grade")
      .eq("id", quizId)
      .eq("is_published", true)
      .maybeSingle();
    if (quizError) throw new Error(quizError.message);
    if (!quiz) throw new ApiError("Không tìm thấy bộ đề đã phát hành.", 404);
    if (Number(quiz.grade) !== user.grade) {
      throw new ApiError("Bộ đề này không thuộc khối lớp của tài khoản.", 403);
    }

    const now = new Date().toISOString();
    const startSessionPayload = {
      user_id: user.id,
      quiz_id: quizId,
      status: "in_progress",
      started_at: now,
      last_seen_at: now,
      completed_at: null,
    };
    const heartbeatSessionPayload = {
      user_id: user.id,
      quiz_id: quizId,
      status: "in_progress",
      started_at: now,
      last_seen_at: now,
      progress_pct: progressPct,
      completed_at: null,
    };
    const legacySessionPayload = {
      user_id: user.id,
      quiz_id: quizId,
      status: "in_progress",
      started_at: now,
      last_seen_at: now,
      completed_at: null,
    };
    if (action === "start") {
      let { error } = await db.from("quiz_tracking_sessions").upsert(
        startSessionPayload,
        { onConflict: "user_id,quiz_id", ignoreDuplicates: true },
      );
      if (isMissingProgressColumnError(error)) {
        ({ error } = await db.from("quiz_tracking_sessions").upsert(
          legacySessionPayload,
          { onConflict: "user_id,quiz_id", ignoreDuplicates: true },
        ));
      }
      if (error) throw new Error(error.message);
    } else {
      let updateResult = await db
        .from("quiz_tracking_sessions")
        .update({
          status: "in_progress",
          last_seen_at: now,
          progress_pct: progressPct,
        })
        .eq("user_id", user.id)
        .eq("quiz_id", quizId)
        .select("user_id")
        .maybeSingle();
      if (isMissingProgressColumnError(updateResult.error)) {
        updateResult = await db
          .from("quiz_tracking_sessions")
          .update({
            status: "in_progress",
            last_seen_at: now,
          })
          .eq("user_id", user.id)
          .eq("quiz_id", quizId)
          .select("user_id")
          .maybeSingle();
      }
      const { data: existing, error: updateError } = updateResult;
      if (updateError) throw new Error(updateError.message);
      if (!existing) {
        let { error } = await db
          .from("quiz_tracking_sessions")
          .upsert(heartbeatSessionPayload, {
            onConflict: "user_id,quiz_id",
            ignoreDuplicates: true,
          });
        if (isMissingProgressColumnError(error)) {
          ({ error } = await db
            .from("quiz_tracking_sessions")
            .upsert(legacySessionPayload, {
              onConflict: "user_id,quiz_id",
              ignoreDuplicates: true,
            }));
        }
        if (error) throw new Error(error.message);
      }
    }

    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
