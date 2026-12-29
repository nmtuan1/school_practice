import { ApiError } from "./auth";
import type { getSupabase } from "./supabase";
import type { User } from "../types";

type Database = ReturnType<typeof getSupabase>;

export interface TeacherClassAssignment {
  classSectionId: string;
  academicYearId: string;
  grade: number;
}

export interface QuizClassAssignment {
  academicYearId: string;
  grade: number;
  classSectionId: string | null;
}

export function matchingTeacherQuizSections(
  teacherAssignments: TeacherClassAssignment[],
  quizAssignments: QuizClassAssignment[],
  grade?: number,
): string[] {
  return [
    ...new Set(
      teacherAssignments
        .filter(
          (teacherAssignment) =>
            grade === undefined || teacherAssignment.grade === grade,
        )
        .filter((teacherAssignment) =>
          quizAssignments.some(
            (quizAssignment) =>
              quizAssignment.academicYearId ===
                teacherAssignment.academicYearId &&
              quizAssignment.grade === teacherAssignment.grade &&
              (quizAssignment.classSectionId === null ||
                quizAssignment.classSectionId ===
                  teacherAssignment.classSectionId),
          ),
        )
        .map((assignment) => assignment.classSectionId),
    ),
  ];
}

export async function teacherClassAssignments(
  db: Database,
  teacherId: string,
  academicYearId?: string,
): Promise<TeacherClassAssignment[]> {
  let query = db
    .from("teacher_class_assignments")
    .select("class_section_id, academic_year_id, grade")
    .eq("teacher_id", teacherId);
  if (academicYearId) query = query.eq("academic_year_id", academicYearId);

  const { data, error } = await query.order("academic_year_id").order("grade");
  if (error) {
    if (error.code === "PGRST205" || error.code === "42P01") {
      throw new ApiError(
        "Chưa cấu hình phạm vi lớp được phân công cho giáo viên.",
        503,
      );
    }
    throw new Error(`Không thể xác minh lớp được phân công: ${error.message}`);
  }

  return (data ?? []).map((row) => ({
    classSectionId: String(row.class_section_id),
    academicYearId: String(row.academic_year_id),
    grade: Number(row.grade),
  }));
}

export async function assertTeacherClassAccess(
  db: Database,
  user: User,
  classSectionId: string,
  academicYearId?: string,
): Promise<void> {
  if (user.role !== "teacher") return;
  const assignments = await teacherClassAssignments(
    db,
    user.id,
    academicYearId,
  );
  if (
    !assignments.some(
      (assignment) => assignment.classSectionId === classSectionId,
    )
  ) {
    throw new ApiError("Bạn không được phân công quản lý lớp này.", 403);
  }
}

export async function assertTeacherStudentAccess(
  db: Database,
  user: User,
  studentId: string,
  academicYearId?: string,
): Promise<void> {
  if (user.role !== "teacher") return;

  let enrollmentQuery = db
    .from("student_enrollments")
    .select("class_section_id")
    .eq("user_id", studentId);
  if (academicYearId) {
    enrollmentQuery = enrollmentQuery.eq("academic_year_id", academicYearId);
  }
  const { data, error } = await enrollmentQuery;
  if (error) {
    throw new Error(`Không thể xác minh lớp học sinh: ${error.message}`);
  }

  const sectionIds = [
    ...new Set((data ?? []).map((row) => String(row.class_section_id))),
  ];
  if (sectionIds.length === 0) {
    throw new ApiError("Không tìm thấy học sinh trong lớp được phân công.", 404);
  }

  const assignments = await teacherClassAssignments(db, user.id, academicYearId);
  if (
    !sectionIds.some((sectionId) =>
      assignments.some(
        (assignment) => assignment.classSectionId === sectionId,
      ),
    )
  ) {
    throw new ApiError("Không tìm thấy học sinh trong lớp được phân công.", 404);
  }
}

export async function teacherStudentIds(
  db: Database,
  teacherId: string,
  academicYearId?: string,
): Promise<string[]> {
  const assignments = await teacherClassAssignments(
    db,
    teacherId,
    academicYearId,
  );
  const sectionIds = assignments.map((assignment) => assignment.classSectionId);
  if (sectionIds.length === 0) return [];

  const { data, error } = await db
    .from("student_enrollments")
    .select("user_id")
    .in("class_section_id", sectionIds);
  if (error) {
    throw new Error(`Không thể tải học sinh được phân công: ${error.message}`);
  }
  return [...new Set((data ?? []).map((row) => String(row.user_id)))];
}

export async function teacherQuizClassSectionIds(
  db: Database,
  teacherId: string,
  quizId: string,
  grade?: number,
): Promise<string[]> {
  const assignments = await teacherClassAssignments(db, teacherId);
  if (assignments.length === 0) return [];

  const { data, error } = await db
    .from("quiz_assignments")
    .select("academic_year_id, grade, class_section_id")
    .eq("quiz_id", quizId);
  if (error) {
    throw new Error(`Không thể xác minh lớp được gán đề: ${error.message}`);
  }

  return matchingTeacherQuizSections(
    assignments,
    (data ?? []).map((assignment) => ({
      academicYearId: String(assignment.academic_year_id),
      grade: Number(assignment.grade),
      classSectionId: assignment.class_section_id
        ? String(assignment.class_section_id)
        : null,
    })),
    grade,
  );
}
