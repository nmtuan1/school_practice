import { currentUser, errorResponse, toUser } from "@/lib/server/auth";
import {
  assignedQuizIds,
  loadAcademicYearData,
  resolveStudentAcademicContext,
} from "@/lib/server/academic-years";
import { settingsFromRows, toAttempt, toQuiz } from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import {
  isStaffRole,
  type QuizReminder,
  type TeacherCommentMessage,
} from "@/lib/types";

const COMMENT_PAGE_SIZE = 1000;

async function loadStudentCommentMessages(
  db: ReturnType<typeof getSupabase>,
  studentId: string,
): Promise<TeacherCommentMessage[]> {
  const comments: TeacherCommentMessage[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await db
      .from("student_comment_messages")
      .select("id, student_id, attempt_id, author_role, message, created_at")
      .eq("student_id", studentId)
      .order("created_at")
      .order("id")
      .range(offset, offset + COMMENT_PAGE_SIZE - 1);
    if (error) throw new Error(error.message);

    const rows = data ?? [];
    comments.push(
      ...rows.map((row) => ({
        id: String(row.id),
        studentId: String(row.student_id),
        attemptId: row.attempt_id ? String(row.attempt_id) : null,
        authorRole: row.author_role,
        message: String(row.message),
        createdAt: String(row.created_at),
      })),
    );
    offset += rows.length;
    if (rows.length < COMMENT_PAGE_SIZE) break;
  }

  return comments;
}

async function loadStudentQuizReminders(
  db: ReturnType<typeof getSupabase>,
  studentId: string,
): Promise<QuizReminder[]> {
  const { data, error } = await db
    .from("quiz_reminders")
    .select("id, student_id, quiz_id, message, created_at")
    .eq("student_id", studentId)
    .is("dismissed_at", null)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    studentId: String(row.student_id),
    quizId: String(row.quiz_id),
    message: String(row.message),
    createdAt: String(row.created_at),
  }));
}

export async function GET() {
  try {
    const user = await currentUser();
    const isStaff = isStaffRole(user.role);
    const db = getSupabase();
    const studentContext = isStaff
      ? null
      : await resolveStudentAcademicContext(db, user.id);
    const academicData = await loadAcademicYearData(db, user.id, isStaff);
    const currentUserForResponse = studentContext
      ? {
          ...user,
          grade: studentContext.classSection.grade,
          className: studentContext.classSection.className,
        }
      : user;
    const assignedIds = studentContext
      ? await assignedQuizIds(db, studentContext)
      : null;

    let quizQuery = db.from("quizzes").select("*").order("sort_order");
    if (!isStaff) {
      quizQuery = quizQuery.eq("is_published", true);
      if (assignedIds?.length) {
        quizQuery = quizQuery.in("id", assignedIds);
      } else if (assignedIds) {
        quizQuery = quizQuery.eq("id", "__no_assigned_quiz__");
      } else {
        quizQuery = quizQuery.eq("grade", currentUserForResponse.grade);
      }
    }

    const [
      quizResult,
      settingsResult,
      attemptResult,
      teacherComments,
      quizReminders,
      historyQuizResult,
    ] = await Promise.all([
      quizQuery,
      db.from("app_settings").select("key, value"),
      !isStaff
        ? db
            .from("quiz_attempts")
            .select("*")
            .eq("user_id", user.id)
            .order("completed_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      !isStaff
        ? loadStudentCommentMessages(db, user.id)
        : Promise.resolve([] as TeacherCommentMessage[]),
      !isStaff
        ? loadStudentQuizReminders(db, user.id)
        : Promise.resolve([] as QuizReminder[]),
      db.from("quizzes").select("*").order("sort_order"),
    ]);

    if (quizResult.error) throw new Error(quizResult.error.message);
    if (settingsResult.error) throw new Error(settingsResult.error.message);
    if (attemptResult.error) throw new Error(attemptResult.error.message);
    if (historyQuizResult.error) {
      throw new Error(historyQuizResult.error.message);
    }
    const settings = settingsFromRows(settingsResult.data ?? []);

    const latestQuizRows = new Map<
      string,
      (typeof quizResult.data)[number]
    >();
    for (const row of quizResult.data ?? []) {
      const bankId =
        typeof row.bank_id === "string" ? row.bank_id : String(row.id);
      const current = latestQuizRows.get(bankId);
      if (!current || Number(row.version ?? 1) > Number(current.version ?? 1)) {
        latestQuizRows.set(bankId, row);
      }
    }

    let users = [currentUserForResponse];
    if (isStaff) {
      const { data: userRows, error: userError } = await db
        .from("users")
        .select(
          "id, username, full_name, avatar_icon, grade, class_name, role, total_stars, is_active, must_change_password, last_login_at, created_at",
        )
        .order("created_at");
      if (userError) throw new Error(userError.message);
      users = (userRows ?? []).map(toUser);
    }

    return Response.json({
      currentUser: currentUserForResponse,
      currentAcademicYearId: academicData.currentAcademicYearId,
      currentClassSectionId: academicData.currentClassSectionId,
      academicYears: academicData.academicYears,
      classSections: academicData.classSections,
      enrollments: academicData.enrollments,
      users,
      quizzes: [...latestQuizRows.values()]
        .filter(
          (row) =>
            isStaff ||
            (settings.enabledGrades.includes(currentUserForResponse.grade) &&
              settings.gradeSubjects[currentUserForResponse.grade]?.[
                row.subject as keyof typeof settings.grade1Subjects
              ]),
        )
        .map((row) => toQuiz(row)),
      attempts: (attemptResult.data ?? []).map((row) => toAttempt(row)),
      historyQuizzes: (historyQuizResult.data ?? []).map((row) => toQuiz(row)),
      settings,
      teacherComments,
      quizReminders,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
