import {
  ApiError,
  currentUser,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import {
  canMessageStudentClassmate,
  normalizeStudentSocialMessage,
  type StudentSocialIdentity,
  STUDENT_SOCIAL_ONLINE_WINDOW_SECONDS,
} from "@/lib/server/student-social";
import { getSupabase } from "@/lib/server/supabase";
import { isStaffRole } from "@/lib/types";
import {
  assertTeacherStudentAccess,
  teacherClassAssignments,
} from "@/lib/server/teacher-scope";

function onlineCutoff(): string {
  return new Date(
    Date.now() - STUDENT_SOCIAL_ONLINE_WINDOW_SECONDS * 1000,
  ).toISOString();
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    const body = await readJson(request);
    const recipientId =
      typeof body.recipientId === "string" ? body.recipientId.trim() : "";
    const previewStudentId =
      typeof body.previewStudentId === "string"
        ? body.previewStudentId.trim()
        : "";
    const message = normalizeStudentSocialMessage(body.message);
    if (!recipientId || !message) {
      throw new ApiError(
        "Tin nhắn cần có nội dung và không dài quá 200 ký tự.",
        400,
      );
    }
    if (recipientId === user.id || recipientId === previewStudentId) {
      throw new ApiError("Bạn không thể gửi tin nhắn cho chính mình.", 400);
    }

    const db = getSupabase();
    let senderIdentity: StudentSocialIdentity;
    let teacherPreviewSectionIds: string[] | null = null;
    if (user.role === "student") {
      if (previewStudentId) {
        throw new ApiError("Học sinh không thể dùng chế độ xem thử.", 403);
      }
      senderIdentity = user;
    } else {
      if (!isStaffRole(user.role) || !previewStudentId) {
        throw new ApiError(
          "Chỉ học sinh hoặc nhân viên đang xem thử mới có thể gửi tin nhắn.",
          403,
        );
      }

      const { data: previewStudent, error: previewStudentError } = await db
        .from("users")
        .select("id, role, grade, class_name, is_active")
        .eq("id", previewStudentId)
        .maybeSingle();
      if (previewStudentError) throw new Error(previewStudentError.message);
      if (
        !previewStudent ||
        previewStudent.role !== "student" ||
        !previewStudent.is_active
      ) {
        throw new ApiError("Không tìm thấy học sinh đang được xem.", 404);
      }

      await assertTeacherStudentAccess(db, user, previewStudentId);
      if (user.role === "teacher") {
        const assignments = await teacherClassAssignments(db, user.id);
        const sectionIds = assignments.map(
          (assignment) => assignment.classSectionId,
        );
        const { data: previewEnrollments, error: previewEnrollmentError } =
          await db
            .from("student_enrollments")
            .select("class_section_id")
            .eq("user_id", previewStudentId)
            .in("class_section_id", sectionIds);
        if (previewEnrollmentError) {
          throw new Error(previewEnrollmentError.message);
        }
        teacherPreviewSectionIds = [
          ...new Set(
            (previewEnrollments ?? []).map((row) =>
              String(row.class_section_id),
            ),
          ),
        ];
        if (teacherPreviewSectionIds.length === 0) {
          throw new ApiError("Không tìm thấy học sinh trong lớp được phân công.", 404);
        }
      }

      senderIdentity = {
        role: String(previewStudent.role),
        grade: Number(previewStudent.grade),
        className: String(previewStudent.class_name),
        isActive: Boolean(previewStudent.is_active),
      };
    }

    const { data: recipient, error: recipientError } = await db
      .from("users")
      .select("id, role, grade, class_name, is_active")
      .eq("id", recipientId)
      .maybeSingle();
    if (recipientError) throw new Error(recipientError.message);
    if (
      !recipient ||
      !canMessageStudentClassmate(senderIdentity, {
        role: String(recipient.role),
        grade: Number(recipient.grade),
        className: String(recipient.class_name),
        isActive: Boolean(recipient.is_active),
      })
    ) {
      throw new ApiError("Chỉ có thể nhắn cho học sinh đang học cùng lớp.", 404);
    }
    if (teacherPreviewSectionIds) {
      const { data: recipientEnrollments, error: recipientEnrollmentError } =
        await db
          .from("student_enrollments")
          .select("class_section_id")
          .eq("user_id", recipientId)
          .in("class_section_id", teacherPreviewSectionIds);
      if (recipientEnrollmentError) {
        throw new Error(recipientEnrollmentError.message);
      }
      if (!recipientEnrollments?.length) {
        throw new ApiError(
          "Chỉ có thể nhắn cho học sinh cùng lớp được phân công.",
          404,
        );
      }
    }

    const { data: recipientSessions, error: presenceError } = await db
      .from("student_presence_sessions")
      .select("is_taking_quiz")
      .eq("user_id", recipientId)
      .eq("is_active", true)
      .gte("last_seen_at", onlineCutoff());
    if (presenceError) throw new Error(presenceError.message);
    if (!recipientSessions || recipientSessions.length === 0) {
      throw new ApiError("Bạn ấy vừa offline. Hãy thử lại sau.", 409);
    }

    const queued = recipientSessions.some((session) =>
      Boolean(session.is_taking_quiz),
    );
    const { data: result, error } = await db.rpc(
      "enqueue_student_social_message",
      {
        p_sender_user_id: user.id,
        p_recipient_user_id: recipientId,
        p_message_body: message,
      },
    );
    if (error) throw new Error(error.message);
    if (result === "rate_limited") {
      throw new ApiError("Bạn gửi tin nhắn hơi nhanh. Hãy chờ vài giây.", 429);
    }
    if (result === "queue_full") {
      throw new ApiError(
        "Bạn ấy đang có nhiều tin nhắn chờ. Hãy thử lại sau.",
        429,
      );
    }
    if (result !== "sent") {
      throw new Error("Máy chủ trả về trạng thái gửi tin nhắn không hợp lệ.");
    }

    return Response.json({ ok: true, queued });
  } catch (error) {
    return errorResponse(error);
  }
}
