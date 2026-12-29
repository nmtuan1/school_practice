import type {
  AcademicYear,
  ClassSection,
  StudentEnrollment,
  User,
} from "@/lib/types";
import { ApiError } from "./auth";
import { getSupabase } from "./supabase";
import { teacherClassAssignments } from "./teacher-scope";

type Database = ReturnType<typeof getSupabase>;

export interface StudentAcademicContext {
  academicYear: AcademicYear;
  enrollment: StudentEnrollment;
  classSection: ClassSection;
}

export interface AcademicYearData {
  academicYears: AcademicYear[];
  classSections: ClassSection[];
  enrollments: StudentEnrollment[];
  currentAcademicYearId: string | null;
  currentClassSectionId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMissingAcademicYearSchema(error: unknown): boolean {
  if (!isRecord(error)) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    (typeof error.message === "string" &&
      error.message.includes("academic_year"))
  );
}

export function toAcademicYear(row: Record<string, unknown>): AcademicYear {
  return {
    id: String(row.id),
    code: String(row.code),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    isCurrent: Boolean(row.is_current),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toClassSection(row: Record<string, unknown>): ClassSection {
  return {
    id: String(row.id),
    academicYearId: String(row.academic_year_id),
    grade: Number(row.grade),
    className: String(row.class_name),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toEnrollment(row: Record<string, unknown>): StudentEnrollment {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    academicYearId: String(row.academic_year_id),
    classSectionId: String(row.class_section_id),
    grade: Number(row.grade),
    createdAt: String(row.created_at),
  };
}

export async function academicYearById(
  db: Database,
  academicYearId: string,
): Promise<AcademicYear | null> {
  const result = await db
    .from("academic_years")
    .select(
      "id, code, start_date, end_date, is_current, created_at, updated_at",
    )
    .eq("id", academicYearId)
    .maybeSingle();
  if (result.error) {
    if (isMissingAcademicYearSchema(result.error)) return null;
    throw new Error(result.error.message);
  }
  return result.data ? toAcademicYear(result.data) : null;
}

export async function currentAcademicYear(
  db: Database,
): Promise<AcademicYear | null> {
  const settingResult = await db
    .from("app_settings")
    .select("value")
    .eq("key", "current_academic_year")
    .maybeSingle();
  if (settingResult.error) throw new Error(settingResult.error.message);

  const configuredCode =
    typeof settingResult.data?.value === "string"
      ? settingResult.data.value
      : null;

  let query = db
    .from("academic_years")
    .select(
      "id, code, start_date, end_date, is_current, created_at, updated_at",
    );
  if (configuredCode) {
    query = query.eq("code", configuredCode);
  } else {
    query = query.eq("is_current", true);
  }

  const result = await query.maybeSingle();
  if (result.error) {
    if (isMissingAcademicYearSchema(result.error)) return null;
    throw new Error(result.error.message);
  }
  if (result.data) return toAcademicYear(result.data);

  const fallbackResult = await db
    .from("academic_years")
    .select(
      "id, code, start_date, end_date, is_current, created_at, updated_at",
    )
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (fallbackResult.error) {
    if (isMissingAcademicYearSchema(fallbackResult.error)) return null;
    throw new Error(fallbackResult.error.message);
  }
  return fallbackResult.data ? toAcademicYear(fallbackResult.data) : null;
}

export async function assignQuizToAcademicYearGradeWide(
  db: Database,
  academicYearId: string,
  quizId: string,
  grade: number,
): Promise<void> {
  const { error } = await db.from("quiz_assignments").insert({
    academic_year_id: academicYearId,
    quiz_id: quizId,
    grade,
    class_section_id: null,
    is_published: true,
    available_from: null,
    available_until: null,
  });
  if (error) throw new Error(error.message);
}

export async function assignUnassignedPublishedQuizzes(
  db: Database,
  academicYearId: string,
): Promise<number> {
  const quizResult = await db
    .from("quizzes")
    .select("id, grade")
    .eq("is_published", true);
  if (quizResult.error) throw new Error(quizResult.error.message);

  const quizzes = quizResult.data ?? [];
  if (quizzes.length === 0) return 0;

  const quizIds = quizzes.map((quiz) => String(quiz.id));
  const assignmentResult = await db
    .from("quiz_assignments")
    .select("quiz_id")
    .eq("academic_year_id", academicYearId)
    .in("quiz_id", quizIds);
  if (assignmentResult.error) {
    throw new Error(assignmentResult.error.message);
  }

  const assignedQuizIds = new Set(
    (assignmentResult.data ?? []).map((assignment) =>
      String(assignment.quiz_id),
    ),
  );
  const assignments = quizzes
    .filter((quiz) => !assignedQuizIds.has(String(quiz.id)))
    .map((quiz) => ({
      academic_year_id: academicYearId,
      quiz_id: String(quiz.id),
      grade: Number(quiz.grade),
      class_section_id: null,
      is_published: true,
      available_from: null,
      available_until: null,
    }));

  if (assignments.length === 0) return 0;

  const { error } = await db.from("quiz_assignments").upsert(assignments, {
    onConflict: "academic_year_id,quiz_id,grade,class_section_id",
    ignoreDuplicates: true,
  });
  if (error) throw new Error(error.message);
  return assignments.length;
}

export async function resolveStudentAcademicContext(
  db: Database,
  userId: string,
  academicYearId?: string,
): Promise<StudentAcademicContext | null> {
  const academicYear = academicYearId
    ? await academicYearById(db, academicYearId)
    : await currentAcademicYear(db);
  if (!academicYear) return null;

  const enrollmentResult = await db
    .from("student_enrollments")
    .select("*")
    .eq("user_id", userId)
    .eq("academic_year_id", academicYear.id)
    .maybeSingle();
  if (enrollmentResult.error) {
    if (isMissingAcademicYearSchema(enrollmentResult.error)) return null;
    throw new Error(enrollmentResult.error.message);
  }

  if (!enrollmentResult.data) return null;

  const sectionResult = await db
    .from("class_sections")
    .select("*")
    .eq("id", enrollmentResult.data.class_section_id)
    .maybeSingle();
  if (sectionResult.error) {
    if (isMissingAcademicYearSchema(sectionResult.error)) return null;
    throw new Error(sectionResult.error.message);
  }
  if (!sectionResult.data) return null;

  const enrollment = toEnrollment(enrollmentResult.data);
  const classSection = toClassSection(sectionResult.data);
  if (
    enrollment.academicYearId !== academicYear.id ||
    classSection.academicYearId !== academicYear.id ||
    enrollment.grade !== classSection.grade
  ) {
    throw new Error("Dữ liệu ghi danh không khớp với niên khóa.");
  }

  return { academicYear, enrollment, classSection };
}

export async function requireStudentAcademicContext(
  db: Database,
  userId: string,
): Promise<StudentAcademicContext> {
  const context = await resolveStudentAcademicContext(db, userId);
  if (!context) {
    throw new ApiError(
      "Chưa cấu hình niên khóa và lớp ghi danh cho tài khoản học sinh.",
      503,
    );
  }
  return context;
}

export async function loadAcademicYearData(
  db: Database,
  userId: string,
  isStaff: boolean,
  role?: User["role"],
): Promise<AcademicYearData> {
  const yearResult = await db
    .from("academic_years")
    .select(
      "id, code, start_date, end_date, is_current, created_at, updated_at",
    )
    .order("start_date", { ascending: false });
  if (yearResult.error) {
    if (isMissingAcademicYearSchema(yearResult.error)) {
      return {
        academicYears: [],
        classSections: [],
        enrollments: [],
        currentAcademicYearId: null,
        currentClassSectionId: null,
      };
    }
    throw new Error(yearResult.error.message);
  }

  const academicYears = (yearResult.data ?? []).map((row) =>
    toAcademicYear(row),
  );
  const assignments =
    role === "teacher"
      ? await teacherClassAssignments(db, userId)
      : null;
  const assignedSectionIds = assignments
    ? assignments.map((assignment) => assignment.classSectionId)
    : [];
  const assignedYearIds = assignments
    ? new Set(assignments.map((assignment) => assignment.academicYearId))
    : null;
  const visibleAcademicYears = assignedYearIds
    ? academicYears.filter((year) => assignedYearIds.has(year.id))
    : academicYears;
  const currentAcademicYearId =
    visibleAcademicYears.find((year) => year.isCurrent)?.id ??
    visibleAcademicYears[0]?.id ??
    null;

  let enrollmentQuery = db.from("student_enrollments").select("*");
  if (role === "teacher") {
    if (assignedSectionIds.length === 0) {
      return {
        academicYears: visibleAcademicYears,
        classSections: [],
        enrollments: [],
        currentAcademicYearId,
        currentClassSectionId: null,
      };
    }
    enrollmentQuery = enrollmentQuery.in("class_section_id", assignedSectionIds);
  } else if (!isStaff) {
    enrollmentQuery = enrollmentQuery.eq("user_id", userId);
  }
  const enrollmentResult = await enrollmentQuery.order("created_at");
  if (enrollmentResult.error) {
    if (isMissingAcademicYearSchema(enrollmentResult.error)) {
      return {
        academicYears: visibleAcademicYears,
        classSections: [],
        enrollments: [],
        currentAcademicYearId,
        currentClassSectionId: null,
      };
    }
    throw new Error(enrollmentResult.error.message);
  }
  const enrollments = (enrollmentResult.data ?? []).map((row) =>
    toEnrollment(row),
  );

  let sectionQuery = db.from("class_sections").select("*");
  if (role === "teacher") {
    if (assignedSectionIds.length === 0) {
      return {
        academicYears: visibleAcademicYears,
        classSections: [],
        enrollments,
        currentAcademicYearId,
        currentClassSectionId: null,
      };
    }
    sectionQuery = sectionQuery.in("id", assignedSectionIds);
  } else if (!isStaff) {
    const sectionIds = [...new Set(enrollments.map((e) => e.classSectionId))];
    if (sectionIds.length === 0) {
      return {
        academicYears: visibleAcademicYears,
        classSections: [],
        enrollments,
        currentAcademicYearId,
        currentClassSectionId: null,
      };
    }
    sectionQuery = sectionQuery.in("id", sectionIds);
  }
  const sectionResult = await sectionQuery
    .order("academic_year_id")
    .order("grade");
  if (sectionResult.error) {
    if (isMissingAcademicYearSchema(sectionResult.error)) {
      return {
        academicYears,
        classSections: [],
        enrollments,
        currentAcademicYearId,
        currentClassSectionId: null,
      };
    }
    throw new Error(sectionResult.error.message);
  }
  const classSections = (sectionResult.data ?? []).map((row) =>
    toClassSection(row),
  );
  const currentEnrollment = enrollments.find(
    (enrollment) => enrollment.academicYearId === currentAcademicYearId,
  );

  return {
    academicYears,
    classSections,
    enrollments,
    currentAcademicYearId,
    currentClassSectionId: currentEnrollment?.classSectionId ?? null,
  };
}

export async function assignedQuizGrades(
  db: Database,
  context: StudentAcademicContext,
): Promise<Map<string, number>> {
  const result = await db
    .from("quiz_assignments")
    .select(
      "quiz_id, grade, class_section_id, is_published, available_from, available_until",
    )
    .eq("academic_year_id", context.academicYear.id)
    .eq("is_published", true);

  if (result.error) {
    if (
      result.error.code === "PGRST205" ||
      result.error.code === "PGRST204" ||
      result.error.code === "42P01" ||
      result.error.code === "42703" ||
      (typeof result.error.message === "string" &&
        result.error.message.includes("quiz_assignments"))
    ) {
      throw new ApiError(
        "Chưa cấu hình phân công bộ đề cho học sinh.",
        503,
      );
    }
    throw new Error(result.error.message);
  }

  const now = Date.now();
  const activeAssignments = (result.data ?? [])
    .filter(
      (row) =>
        row.class_section_id === null ||
        (row.class_section_id === context.classSection.id &&
          Number(row.grade) === context.classSection.grade),
    )
    .filter((row) => {
      const availableFrom = row.available_from
        ? Date.parse(String(row.available_from))
        : null;
      const availableUntil = row.available_until
        ? Date.parse(String(row.available_until))
        : null;
      return (
        (availableFrom === null || availableFrom <= now) &&
        (availableUntil === null || availableUntil >= now)
      );
    });
  const gradesByQuiz = new Map<string, number>();
  const conflictingQuizIds = new Set<string>();
  for (const assignment of activeAssignments) {
    const quizId = String(assignment.quiz_id);
    const grade = Number(assignment.grade);
    const existingGrade = gradesByQuiz.get(quizId);
    if (existingGrade !== undefined && existingGrade !== grade) {
      conflictingQuizIds.add(quizId);
    } else {
      gradesByQuiz.set(quizId, grade);
    }
  }
  for (const quizId of conflictingQuizIds) {
    gradesByQuiz.delete(quizId);
  }
  return gradesByQuiz;
}
