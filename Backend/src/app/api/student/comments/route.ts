import { ApiError, currentUser, errorResponse, readJson } from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới có thể trả lời nhận xét.", 403);
    }

    const body = await readJson(request);
    if (
      typeof body.message !== "string" ||
      body.message.trim().length === 0 ||
      body.message.length > 2000 ||
      (body.attemptId !== undefined &&
        body.attemptId !== null &&
        (typeof body.attemptId !== "string" ||
          !UUID_PATTERN.test(body.attemptId)))
    ) {
      throw new ApiError("Nội dung trả lời không hợp lệ.", 400);
    }

    const attemptId =
      typeof body.attemptId === "string" ? body.attemptId : null;
    const db = getSupabase();
    if (attemptId) {
      const { data: attempt, error: attemptError } = await db
        .from("quiz_attempts")
        .select("id")
        .eq("id", attemptId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (attemptError) throw new Error(attemptError.message);
      if (!attempt) throw new ApiError("Không tìm thấy lượt làm bài.", 404);
    }

    let threadQuery = db
      .from("student_comment_messages")
      .select("id")
      .eq("student_id", user.id)
      .in("author_role", ["admin", "teacher"]);
    threadQuery = attemptId
      ? threadQuery.eq("attempt_id", attemptId)
      : threadQuery.is("attempt_id", null);
    const { data: teacherMessage, error: threadError } = await threadQuery
      .limit(1)
      .maybeSingle();
    if (threadError) throw new Error(threadError.message);
    if (!teacherMessage) {
      throw new ApiError("Chưa có nhận xét để trả lời.", 403);
    }

    const { data, error } = await db
      .from("student_comment_messages")
      .insert({
        student_id: user.id,
        attempt_id: attemptId,
        author_id: user.id,
        author_role: "student",
        message: body.message.trim(),
      })
      .select("id, student_id, attempt_id, author_role, message, created_at")
      .single();
    if (error) throw new Error(error.message);

    return Response.json({
      message: {
        id: String(data.id),
        studentId: String(data.student_id),
        attemptId: data.attempt_id ? String(data.attempt_id) : null,
        authorRole: data.author_role,
        message: String(data.message),
        createdAt: String(data.created_at),
      },
    }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
