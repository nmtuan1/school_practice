import { currentUser, errorResponse, toUser } from "@/lib/server/auth";
import { settingsFromRows, toAttempt, toQuiz } from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import { isStaffRole } from "@/lib/types";

export async function GET() {
  try {
    const user = await currentUser();
    const isStaff = isStaffRole(user.role);
    const db = getSupabase();
    let quizQuery = db.from("quizzes").select("*").order("sort_order");
    if (!isStaff) {
      quizQuery = quizQuery
        .eq("grade", user.grade)
        .eq("is_published", true);
    }

    const [quizResult, settingsResult, attemptResult] = await Promise.all([
      quizQuery,
      db.from("app_settings").select("key, value"),
      !isStaff
        ? db
            .from("quiz_attempts")
            .select("*")
            .eq("user_id", user.id)
            .order("completed_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (quizResult.error) throw new Error(quizResult.error.message);
    if (settingsResult.error) throw new Error(settingsResult.error.message);
    if (attemptResult.error) throw new Error(attemptResult.error.message);
    const settings = settingsFromRows(settingsResult.data ?? []);

    let users = [user];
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
      currentUser: user,
      users,
      quizzes: (quizResult.data ?? [])
        .filter(
          (row) =>
            isStaff ||
            (settings.enabledGrades.includes(user.grade) &&
              (user.grade !== 1 ||
                settings.grade1Subjects[
                  row.subject as keyof typeof settings.grade1Subjects
                ])),
        )
        .map((row) => toQuiz(row)),
      attempts: (attemptResult.data ?? []).map((row) => toAttempt(row)),
      settings,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
