import { describe, expect, it } from "vitest";
import {
  assignedQuizGrades,
  assignQuizToAcademicYearGradeWide,
  assignUnassignedPublishedQuizzes,
  requireStudentAcademicContext,
} from "./academic-years";
import type { getSupabase } from "./supabase";

function createAssignmentDatabase(
  result: {
    data: unknown[] | null;
    error: { code?: string; message?: string } | null;
  },
) {
  const query = {
    select() {
      return query;
    },
    eq() {
      return query;
    },
    then(
      resolve: (value: typeof result) => unknown,
    ) {
      return Promise.resolve(result).then(resolve);
    },
  };
  return {
    from() {
      return query;
    },
  } as unknown as ReturnType<typeof getSupabase>;
}

describe("assignedQuizGrades", () => {
  it("keeps grade-wide assignments and only assignments for the enrolled class", async () => {
    const db = createAssignmentDatabase({ data: [
      {
        quiz_id: "grade-wide",
        grade: 1,
        class_section_id: null,
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "current-class",
        grade: 1,
        class_section_id: "section-1",
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "wrong-class-grade",
        grade: 2,
        class_section_id: "section-1",
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "other-class",
        grade: 1,
        class_section_id: "section-2",
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "expired",
        grade: 1,
        class_section_id: null,
        is_published: true,
        available_from: null,
        available_until: "2020-01-01T00:00:00.000Z",
      },
    ], error: null });

    const result = await assignedQuizGrades(db, {
      academicYear: {
        id: "year-1",
        code: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        isCurrent: true,
        createdAt: "",
        updatedAt: "",
      },
      enrollment: {
        id: "enrollment-1",
        userId: "student-1",
        academicYearId: "year-1",
        classSectionId: "section-1",
        grade: 1,
        createdAt: "",
      },
      classSection: {
        id: "section-1",
        academicYearId: "year-1",
        grade: 1,
        className: "1A",
        createdAt: "",
        updatedAt: "",
      },
    });

    expect(result).toEqual(
      new Map([
        ["grade-wide", 1],
        ["current-class", 1],
      ]),
    );
  });

  it("returns an empty allowlist when no assignments exist", async () => {
    const db = createAssignmentDatabase({ data: [], error: null });

    await expect(
      assignedQuizGrades(db, {
        academicYear: {
          id: "year-1",
          code: "2026-2027",
          startDate: "2026-09-01",
          endDate: "2027-06-30",
          isCurrent: true,
          createdAt: "",
          updatedAt: "",
        },
        enrollment: {
          id: "enrollment-1",
          userId: "student-1",
          academicYearId: "year-1",
          classSectionId: "section-1",
          grade: 1,
          createdAt: "",
        },
        classSection: {
          id: "section-1",
          academicYearId: "year-1",
          grade: 1,
          className: "1A",
          createdAt: "",
          updatedAt: "",
        },
      }),
    ).resolves.toEqual(new Map());
  });

  it("fails closed when the assignments table is unavailable", async () => {
    const db = createAssignmentDatabase({
      data: null,
      error: { code: "PGRST205", message: "quiz_assignments not found" },
    });

    await expect(
      assignedQuizGrades(db, {
        academicYear: {
          id: "year-1",
          code: "2026-2027",
          startDate: "2026-09-01",
          endDate: "2027-06-30",
          isCurrent: true,
          createdAt: "",
          updatedAt: "",
        },
        enrollment: {
          id: "enrollment-1",
          userId: "student-1",
          academicYearId: "year-1",
          classSectionId: "section-1",
          grade: 1,
          createdAt: "",
        },
        classSection: {
          id: "section-1",
          academicYearId: "year-1",
          grade: 1,
          className: "1A",
          createdAt: "",
          updatedAt: "",
        },
      }),
    ).rejects.toMatchObject({ status: 503 });
  });

  it("fails closed when the student has no resolvable academic year", async () => {
    const query = {
      select() {
        return query;
      },
      eq() {
        return query;
      },
      order() {
        return query;
      },
      limit() {
        return query;
      },
      async maybeSingle() {
        return { data: null, error: null };
      },
    };
    const db = {
      from() {
        return query;
      },
    } as unknown as ReturnType<typeof getSupabase>;

    await expect(
      requireStudentAcademicContext(db, "student-1"),
    ).rejects.toMatchObject({ status: 503 });
  });

  it("rejects inconsistent assignment grades for the same quiz", async () => {
    const db = createAssignmentDatabase({
      data: [
        {
          quiz_id: "quiz-1",
          grade: 1,
          class_section_id: null,
          is_published: true,
          available_from: null,
          available_until: null,
        },
        {
          quiz_id: "quiz-1",
          grade: 2,
          class_section_id: null,
          is_published: true,
          available_from: null,
          available_until: null,
        },
      ],
      error: null,
    });

    const result = await assignedQuizGrades(db, {
      academicYear: {
        id: "year-1",
        code: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        isCurrent: true,
        createdAt: "",
        updatedAt: "",
      },
      enrollment: {
        id: "enrollment-1",
        userId: "student-1",
        academicYearId: "year-1",
        classSectionId: "section-1",
        grade: 1,
        createdAt: "",
      },
      classSection: {
        id: "section-1",
        academicYearId: "year-1",
        grade: 1,
        className: "1A",
        createdAt: "",
        updatedAt: "",
      },
    });

    expect(result.has("quiz-1")).toBe(false);
  });
});

describe("assignQuizToAcademicYearGradeWide", () => {
  it("creates an active grade-wide assignment for the selected year", async () => {
    let insertedRow: unknown;
    const db = {
      from(table: string) {
        expect(table).toBe("quiz_assignments");
        return {
          insert(row: unknown) {
            insertedRow = row;
            return Promise.resolve({ error: null });
          },
        };
      },
    } as unknown as ReturnType<typeof getSupabase>;

    await assignQuizToAcademicYearGradeWide(
      db,
      "year-1",
      "grade-1-math-new",
      1,
    );

    expect(insertedRow).toEqual({
      academic_year_id: "year-1",
      quiz_id: "grade-1-math-new",
      grade: 1,
      class_section_id: null,
      is_published: true,
      available_from: null,
      available_until: null,
    });
  });
});

describe("assignUnassignedPublishedQuizzes", () => {
  it("adds grade-wide assignments only for published quizzes without an assignment", async () => {
    let upsertedRows: unknown;
    let upsertOptions: unknown;
    const quizQuery = {
      select() {
        return this;
      },
      eq() {
        return Promise.resolve({
          data: [
            { id: "already-assigned", grade: 1 },
            { id: "unassigned", grade: 1 },
          ],
          error: null,
        });
      },
    };
    const assignmentQuery = {
      select() {
        return this;
      },
      eq() {
        return this;
      },
      in() {
        return Promise.resolve({
          data: [{ quiz_id: "already-assigned" }],
          error: null,
        });
      },
      upsert(rows: unknown, options: unknown) {
        upsertedRows = rows;
        upsertOptions = options;
        return Promise.resolve({ error: null });
      },
    };
    const db = {
      from(table: string) {
        return table === "quizzes" ? quizQuery : assignmentQuery;
      },
    } as unknown as ReturnType<typeof getSupabase>;

    await expect(
      assignUnassignedPublishedQuizzes(db, "year-1"),
    ).resolves.toBe(1);
    expect(upsertedRows).toEqual([
      {
        academic_year_id: "year-1",
        quiz_id: "unassigned",
        grade: 1,
        class_section_id: null,
        is_published: true,
        available_from: null,
        available_until: null,
      },
    ]);
    expect(upsertOptions).toEqual({
      onConflict: "academic_year_id,quiz_id,grade,class_section_id",
      ignoreDuplicates: true,
    });
  });
});

describe("assignQuizToAcademicYearGradeWide errors", () => {
  it("surfaces assignment persistence errors", async () => {
    const db = {
      from() {
        return {
          insert() {
            return Promise.resolve({
              error: { message: "assignment insert failed" },
            });
          },
        };
      },
    } as unknown as ReturnType<typeof getSupabase>;

    await expect(
      assignQuizToAcademicYearGradeWide(db, "year-1", "quiz-1", 1),
    ).rejects.toThrow("assignment insert failed");
  });
});
