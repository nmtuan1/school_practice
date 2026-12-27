import {
  ApiError,
  currentUser,
  errorResponse,
} from "@/lib/server/auth";
import {
  buildWeeklyStudentLeaderboards,
  buildStudentLeaderboards,
  type LeaderboardAttemptRow,
  type LeaderboardStudentRow,
} from "@/lib/server/student-leaderboards";
import { getSupabase } from "@/lib/server/supabase";
import { isStaffRole } from "@/lib/types";

const PAGE_SIZE = 1000;

async function loadClassmates(
  grade: number,
  className: string,
): Promise<LeaderboardStudentRow[]> {
  const db = getSupabase();
  const students: LeaderboardStudentRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await db
      .from("users")
      .select("id, full_name, avatar_icon, total_stars")
      .eq("grade", grade)
      .eq("class_name", className)
      .eq("role", "student")
      .eq("is_active", true)
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(`Không thể tải danh sách lớp: ${error.message}`);

    const rows = data ?? [];
    students.push(
      ...rows.map((row) => ({
        id: String(row.id),
        full_name: String(row.full_name),
        avatar_icon: String(row.avatar_icon),
        total_stars: Number(row.total_stars),
      })),
    );
    offset += rows.length;
    if (rows.length < PAGE_SIZE) break;
  }

  return students;
}

async function loadAttempts(
  studentIds: string[],
): Promise<LeaderboardAttemptRow[]> {
  if (studentIds.length === 0) return [];

  const db = getSupabase();
  const attempts: LeaderboardAttemptRow[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await db
      .from("quiz_attempts")
      .select(
        "user_id, quiz_id, score, total_questions, stars_earned, duration_seconds, completed_at",
      )
      .in("user_id", studentIds)
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw new Error(`Không thể tải số liệu lớp: ${error.message}`);

    const rows = data ?? [];
    attempts.push(
      ...rows.map((row) => ({
        user_id: String(row.user_id),
        quiz_id: String(row.quiz_id),
        score: Number(row.score),
        total_questions: Number(row.total_questions),
        stars_earned: Number(row.stars_earned),
        duration_seconds:
          row.duration_seconds === null
            ? null
            : Number(row.duration_seconds),
        completed_at: String(row.completed_at),
      })),
    );
    offset += rows.length;
    if (rows.length < PAGE_SIZE) break;
  }

  return attempts;
}

export async function GET(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "student" && !isStaffRole(user.role)) {
      throw new ApiError(
        "Chỉ học sinh và nhân viên nhà trường mới xem được bảng vinh danh lớp.",
        403,
      );
    }

    const url = new URL(request.url);
    const requestedGrade = Number(url.searchParams.get("grade"));
    const requestedClassName = url.searchParams.get("className")?.trim();
    const canUseRequestedClass =
      isStaffRole(user.role) &&
      Number.isInteger(requestedGrade) &&
      requestedGrade >= 1 &&
      requestedGrade <= 12 &&
      Boolean(requestedClassName);
    const grade = canUseRequestedClass ? requestedGrade : user.grade;
    const className = canUseRequestedClass
      ? requestedClassName!
      : user.className;
    const classmates = await loadClassmates(grade, className);
    const attempts = await loadAttempts(classmates.map((student) => student.id));

    return Response.json({
      leaderboards: buildStudentLeaderboards(classmates, attempts),
      weeklyLeaderboards: buildWeeklyStudentLeaderboards(classmates, attempts),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
