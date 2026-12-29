import {
  ApiError,
  currentUser,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import {
  isValidStudentSocialSessionId,
  STUDENT_SOCIAL_ONLINE_WINDOW_SECONDS,
} from "@/lib/server/student-social";
import { getSupabase } from "@/lib/server/supabase";
import { isStaffRole } from "@/lib/types";
import {
  assertTeacherStudentAccess,
  teacherClassAssignments,
} from "@/lib/server/teacher-scope";

function requireStudent(role: string): void {
  if (role !== "student") {
    throw new ApiError("Chỉ học sinh mới dùng được tính năng này.", 403);
  }
}

function onlineCutoff(): string {
  return new Date(
    Date.now() - STUDENT_SOCIAL_ONLINE_WINDOW_SECONDS * 1000,
  ).toISOString();
}

export async function GET(request: Request) {
  try {
    const user = await currentUser();
    const previewStudentId = new URL(request.url).searchParams.get(
      "previewStudentId",
    );
    let viewStudent = {
      id: user.id,
      grade: user.grade,
      className: user.className,
    };
    let teacherClassmateIds: string[] | null = null;

    if (user.role === "student") {
      if (previewStudentId) {
        throw new ApiError("Không thể mở chế độ xem thử học sinh.", 403);
      }
    } else {
      if (!isStaffRole(user.role) || !previewStudentId) {
        throw new ApiError("Chỉ học sinh mới xem được trạng thái online.", 403);
      }

      const { data: previewStudent, error: previewStudentError } =
        await getSupabase()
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

      const db = getSupabase();
      await assertTeacherStudentAccess(db, user, String(previewStudent.id));
      if (user.role === "teacher") {
        const assignments = await teacherClassAssignments(db, user.id);
        const assignedSectionIds = assignments.map(
          (assignment) => assignment.classSectionId,
        );
        const { data: previewEnrollments, error: previewEnrollmentError } =
          await db
            .from("student_enrollments")
            .select("class_section_id")
            .eq("user_id", String(previewStudent.id))
            .in("class_section_id", assignedSectionIds);
        if (previewEnrollmentError) {
          throw new Error(previewEnrollmentError.message);
        }
        const previewSectionIds = [
          ...new Set(
            (previewEnrollments ?? []).map((row) =>
              String(row.class_section_id),
            ),
          ),
        ];
        if (previewSectionIds.length === 0) {
          throw new ApiError("Không tìm thấy học sinh trong lớp được phân công.", 404);
        }
        const { data: peerEnrollments, error: peerEnrollmentError } = await db
          .from("student_enrollments")
          .select("user_id")
          .in("class_section_id", previewSectionIds);
        if (peerEnrollmentError) throw new Error(peerEnrollmentError.message);
        teacherClassmateIds = [
          ...new Set(
            (peerEnrollments ?? []).map((row) => String(row.user_id)),
          ),
        ];
      }

      viewStudent = {
        id: String(previewStudent.id),
        grade: Number(previewStudent.grade),
        className: String(previewStudent.class_name),
      };
    }

    const db = getSupabase();
    let classmatesQuery = db
      .from("users")
      .select("id, full_name, avatar_icon")
      .eq("role", "student")
      .eq("is_active", true)
      .eq("grade", viewStudent.grade)
      .eq("class_name", viewStudent.className)
      .neq("id", viewStudent.id);
    if (teacherClassmateIds) {
      if (teacherClassmateIds.length === 0) {
        return Response.json({ students: [] });
      }
      classmatesQuery = classmatesQuery.in("id", teacherClassmateIds);
    }
    const { data: classmates, error: classmatesError } =
      await classmatesQuery.order("full_name");
    if (classmatesError) throw new Error(classmatesError.message);

    const rows = classmates ?? [];
    if (rows.length === 0) return Response.json({ students: [] });

    const { data: sessions, error: sessionsError } = await db
      .from("student_presence_sessions")
      .select("user_id, is_taking_quiz")
      .in(
        "user_id",
        rows.map((row) => String(row.id)),
      )
      .eq("is_active", true)
      .gte("last_seen_at", onlineCutoff());
    if (sessionsError) throw new Error(sessionsError.message);

    const takingQuizByUser = new Map<string, boolean>();
    for (const session of sessions ?? []) {
      const userId = String(session.user_id);
      takingQuizByUser.set(
        userId,
        Boolean(session.is_taking_quiz) ||
          (takingQuizByUser.get(userId) ?? false),
      );
    }

    return Response.json({
      students: rows.flatMap((student) => {
        const id = String(student.id);
        const isTakingQuiz = takingQuizByUser.get(id);
        return isTakingQuiz === undefined
          ? []
          : [
              {
                id,
                fullName: String(student.full_name),
                avatarIcon: String(student.avatar_icon),
                isTakingQuiz,
              },
            ];
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    requireStudent(user.role);
    const body = await readJson(request);
    const sessionId = body.sessionId;
    if (
      !isValidStudentSocialSessionId(sessionId) ||
      typeof body.isActive !== "boolean" ||
      typeof body.isTakingQuiz !== "boolean"
    ) {
      throw new ApiError("Trạng thái online không hợp lệ.", 400);
    }

    const db = getSupabase();
    const cutoff = onlineCutoff();
    const { error: cleanupError } = await db
      .from("student_presence_sessions")
      .delete()
      .eq("user_id", user.id)
      .lt("last_seen_at", cutoff);
    if (cleanupError) throw new Error(cleanupError.message);

    const { error } = await db.from("student_presence_sessions").upsert(
      {
        user_id: user.id,
        session_id: sessionId,
        last_seen_at: new Date().toISOString(),
        is_active: body.isActive,
        is_taking_quiz: body.isActive && body.isTakingQuiz,
      },
      { onConflict: "user_id,session_id" },
    );
    if (error) throw new Error(error.message);

    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await currentUser();
    requireStudent(user.role);
    const body = await readJson(request);
    if (!isValidStudentSocialSessionId(body.sessionId)) {
      throw new ApiError("Mã phiên online không hợp lệ.", 400);
    }

    const db = getSupabase();
    const { error } = await db
      .from("student_presence_sessions")
      .delete()
      .eq("user_id", user.id)
      .eq("session_id", body.sessionId);
    if (error) throw new Error(error.message);

    const { data: remainingSessions, error: remainingError } = await db
      .from("student_presence_sessions")
      .select("session_id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .gte("last_seen_at", onlineCutoff())
      .limit(1);
    if (remainingError) throw new Error(remainingError.message);
    if (!remainingSessions || remainingSessions.length === 0) {
      const { error: queuedMessagesError } = await db
        .from("student_social_messages")
        .delete()
        .eq("recipient_user_id", user.id);
      if (queuedMessagesError) throw new Error(queuedMessagesError.message);
    }

    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
