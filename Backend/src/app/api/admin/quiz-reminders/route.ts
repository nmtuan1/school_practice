import {
  ApiError,
  errorResponse,
  readJson,
  staffUser,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isMissingReminderTable(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "PGRST205"
  );
}

export async function POST(request: Request) {
  try {
    const staff = await staffUser();
    const body = await readJson(request);
    const quizId = typeof body.quizId === "string" ? body.quizId.trim() : "";
    const studentIds = body.studentIds;
    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (
      !quizId ||
      !Array.isArray(studentIds) ||
      studentIds.length === 0 ||
      !studentIds.every(
        (studentId) =>
          typeof studentId === "string" && UUID_PATTERN.test(studentId),
      ) ||
      message.length < 1 ||
      message.length > 500
    ) {
      throw new ApiError("Thông tin nhắc nhở làm bài không hợp lệ.", 400);
    }

    const db = getSupabase();
    const { data: quiz, error: quizError } = await db
      .from("quizzes")
      .select("id, grade, title")
      .eq("id", quizId)
      .eq("is_published", true)
      .maybeSingle();
    if (quizError) throw new Error(quizError.message);
    if (!quiz) throw new ApiError("Không tìm thấy bộ đề đã phát hành.", 404);

    const uniqueStudentIds = [...new Set(studentIds)];
    const { data: students, error: studentsError } = await db
      .from("users")
      .select("id")
      .in("id", uniqueStudentIds)
      .eq("role", "student")
      .eq("grade", Number(quiz.grade))
      .eq("is_active", true);
    if (studentsError) throw new Error(studentsError.message);
    if ((students ?? []).length !== uniqueStudentIds.length) {
      throw new ApiError(
        "Chỉ có thể nhắc học sinh đang hoạt động trong khối của bộ đề.",
        400,
      );
    }

    const { data, error } = await db
      .from("quiz_reminders")
      .insert(
        uniqueStudentIds.map((studentId) => ({
          student_id: studentId,
          quiz_id: quizId,
          author_id: staff.id,
          message,
        })),
      )
      .select("id");
    if (isMissingReminderTable(error)) {
      return Response.json(
        {
          error:
            "Cơ sở dữ liệu chưa có bảng lời nhắc. Hãy áp dụng migration quiz_tracking_reminders.",
        },
        { status: 503 },
      );
    }
    if (error) throw new Error(error.message);

    return Response.json(
      {
        reminderCount: data?.length ?? 0,
        quizTitle: String(quiz.title),
      },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
