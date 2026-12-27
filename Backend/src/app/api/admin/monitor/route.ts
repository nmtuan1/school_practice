import {
  ApiError,
  currentUser,
  errorResponse,
} from "@/lib/server/auth";
import {
  buildUsageAnalytics,
  vietnamDateStartUtc,
  usageAnalyticsCutoff,
  type UsageAnalyticsAttempt,
  type UsageAnalyticsClass,
  type UsageAnalyticsStudent,
} from "@/lib/server/usage-analytics";
import { buildQuizParticipationAnalytics } from "@/lib/server/quiz-participation";
import { getSupabase } from "@/lib/server/supabase";

const PAGE_SIZE = 1000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function fetchAllPages<T>(
  loadPage: (
    from: number,
    to: number,
  ) => Promise<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  let offset = 0;
  while (true) {
    const result = await loadPage(offset, offset + PAGE_SIZE - 1);
    if (result.error) throw new Error(result.error.message);
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
    offset += page.length;
  }
}

async function loadActiveStudentIds(
  db: ReturnType<typeof getSupabase>,
  enrolledStudentIds: string[],
): Promise<Set<string>> {
  const activeIds = new Set<string>();
  const batchSize = 500;
  for (let index = 0; index < enrolledStudentIds.length; index += batchSize) {
    const batch = enrolledStudentIds.slice(index, index + batchSize);
    const result = await db
      .from("users")
      .select("id")
      .in("id", batch)
      .eq("role", "student")
      .eq("is_active", true);
    if (result.error) throw new Error(result.error.message);
    for (const row of result.data ?? []) activeIds.add(String(row.id));
  }
  return activeIds;
}

async function loadPublishedQuizzes(
  db: ReturnType<typeof getSupabase>,
  quizIds: string[],
) {
  const quizzes: {
    id: string;
    grade: number;
    subject: string;
    title: string;
  }[] = [];
  const uniqueIds = [...new Set(quizIds)];
  const batchSize = 500;
  for (let index = 0; index < uniqueIds.length; index += batchSize) {
    const batch = uniqueIds.slice(index, index + batchSize);
    const { data, error } = await db
      .from("quizzes")
      .select("id, grade, subject, title")
      .in("id", batch)
      .eq("is_published", true);
    if (error) throw new Error(error.message);
    quizzes.push(
      ...(data ?? []).map((quiz) => ({
        id: String(quiz.id),
        grade: Number(quiz.grade),
        subject: String(quiz.subject),
        title: String(quiz.title),
      })),
    );
  }
  return quizzes;
}

export async function GET(request: Request) {
  try {
    const user = await currentUser();
    if (user.role !== "admin") {
      throw new ApiError("Bạn không có quyền xem dashboard này.", 403);
    }

    const params = new URL(request.url).searchParams;
    const academicYearId = params.get("academicYearId")?.trim() ?? "";
    const classSectionId = params.get("classSectionId")?.trim() ?? "";
    const gradeValue = params.get("grade")?.trim() ?? "";
    const rangeValue = params.get("rangeDays")?.trim() ?? "30";
    if (!UUID_PATTERN.test(academicYearId)) {
      throw new ApiError("Niên khóa được chọn không hợp lệ.", 400);
    }
    if (classSectionId && !UUID_PATTERN.test(classSectionId)) {
      throw new ApiError("Lớp được chọn không hợp lệ.", 400);
    }
    const rangeDays = Number(rangeValue);
    if (rangeDays !== 30 && rangeDays !== 90 && rangeDays !== 365) {
      throw new ApiError("Khoảng thời gian không hợp lệ.", 400);
    }
    const grade = gradeValue ? Number(gradeValue) : null;
    if (grade !== null && (!Number.isInteger(grade) || grade < 1 || grade > 12)) {
      throw new ApiError("Khối lớp được chọn không hợp lệ.", 400);
    }

    const db = getSupabase();
    const { data: year, error: yearError } = await db
      .from("academic_years")
      .select("id, code, start_date, end_date")
      .eq("id", academicYearId)
      .maybeSingle();
    if (yearError) throw new Error(yearError.message);
    if (!year) throw new ApiError("Không tìm thấy niên khóa.", 404);

    let sectionsQuery = db
      .from("class_sections")
      .select("id, grade, class_name")
      .eq("academic_year_id", academicYearId)
      .order("grade")
      .order("class_name");
    if (grade !== null) sectionsQuery = sectionsQuery.eq("grade", grade);
    const { data: sectionRows, error: sectionsError } = await sectionsQuery;
    if (sectionsError) throw new Error(sectionsError.message);

    const sections: UsageAnalyticsClass[] = (sectionRows ?? []).map((row) => ({
      id: String(row.id),
      grade: Number(row.grade),
      className: String(row.class_name),
    }));
    const selectedSection = sections.find(
      (section) => section.id === classSectionId,
    );
    if (
      classSectionId &&
      !selectedSection
    ) {
      throw new ApiError("Lớp không thuộc niên khóa hoặc khối đã chọn.", 400);
    }

    const cutoff = usageAnalyticsCutoff(
      new Date(),
      String(year.end_date),
    );
    const { endDate: today, asOf, isLive } = cutoff;
    const [enrollmentRows, assignmentRows, attemptRows] = await Promise.all([
      fetchAllPages(async (from, to) => {
        let query = db
          .from("student_enrollments")
          .select("user_id, class_section_id, grade")
          .eq("academic_year_id", academicYearId)
          .order("user_id");
        if (classSectionId) query = query.eq("class_section_id", classSectionId);
        else if (grade !== null) query = query.eq("grade", grade);
        return await query.range(from, to);
      }),
      fetchAllPages(async (from, to) => {
        let query = db
          .from("quiz_assignments")
          .select("quiz_id, grade, class_section_id")
          .eq("academic_year_id", academicYearId)
          .eq("is_published", true)
          .order("grade")
          .order("quiz_id")
          .order("id");
        if (selectedSection) {
          query = query
            .eq("grade", selectedSection.grade)
            .or(
              `class_section_id.is.null,class_section_id.eq.${classSectionId}`,
            );
        } else if (grade !== null) {
          query = query.eq("grade", grade);
        }
        return await query.range(from, to);
      }),
      fetchAllPages(async (from, to) => {
        let query = db
          .from("quiz_attempts")
          .select(
            "user_id, quiz_id, class_section_id, completed_at, score, total_questions",
          )
          .eq("academic_year_id", academicYearId)
          .gte("completed_at", vietnamDateStartUtc(String(year.start_date)))
          .lte("completed_at", asOf)
          .order("completed_at")
          .order("id");
        if (classSectionId) query = query.eq("class_section_id", classSectionId);
        else if (grade !== null) query = query.eq("grade", grade);
        if (String(year.start_date) > today) {
          return { data: [], error: null };
        }
        return await query.range(from, to);
      }),
    ]);
    const quizzes = await loadPublishedQuizzes(
      db,
      assignmentRows.map((row) => String(row.quiz_id)),
    );

    const activeStudentIds = await loadActiveStudentIds(
      db,
      enrollmentRows.map((row) => String(row.user_id)),
    );
    const students: UsageAnalyticsStudent[] = enrollmentRows
      .filter((row) => activeStudentIds.has(String(row.user_id)))
      .map((row) => {
        const section = sections.find(
          (item) => item.id === String(row.class_section_id),
        );
        return {
          id: String(row.user_id),
          classSectionId: String(row.class_section_id),
          grade: Number(row.grade),
          className: section?.className ?? "",
        };
      });
    const attempts: UsageAnalyticsAttempt[] = attemptRows.map((row) => ({
      userId: String(row.user_id),
      classSectionId: row.class_section_id
        ? String(row.class_section_id)
        : null,
      completedAt: String(row.completed_at),
      score: Number(row.score),
      totalQuestions: Number(row.total_questions),
    }));
    const quizParticipation = buildQuizParticipationAnalytics({
      students: students.map((student) => ({
        id: student.id,
        grade: student.grade,
        classSectionId: student.classSectionId,
      })),
      assignments: assignmentRows.map((row) => ({
        quizId: String(row.quiz_id),
        grade: Number(row.grade),
        classSectionId: row.class_section_id
          ? String(row.class_section_id)
          : null,
      })),
      quizzes,
      attempts: attemptRows.map((row) => ({
        userId: String(row.user_id),
        quizId: String(row.quiz_id),
      })),
    });

    return Response.json(
      {
        academicYear: {
          id: String(year.id),
          code: String(year.code),
          startDate: String(year.start_date),
          endDate: String(year.end_date),
        },
        asOf,
        isLive,
        ...buildUsageAnalytics({
          students,
          classes: sections,
          attempts,
          today,
          rangeDays,
        }),
        subjectParticipation: quizParticipation,
      },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
