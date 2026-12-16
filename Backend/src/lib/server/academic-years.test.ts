import { describe, expect, it } from "vitest";
import {
  assignedQuizIds,
  assignQuizToAcademicYearGradeWide,
} from "./academic-years";
import type { getSupabase } from "./supabase";

function createAssignmentDatabase(rows: unknown[]) {
  const query = {
    select() {
      return query;
    },
    eq() {
      return query;
    },
    then(
      resolve: (value: { data: unknown[]; error: null }) => unknown,
    ) {
      return Promise.resolve({ data: rows, error: null }).then(resolve);
    },
  };
  return {
    from() {
      return query;
    },
  } as unknown as ReturnType<typeof getSupabase>;
}

describe("assignedQuizIds", () => {
  it("keeps grade-wide assignments and only matching class assignments", async () => {
    const db = createAssignmentDatabase([
      {
        quiz_id: "grade-wide",
        class_section_id: null,
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "current-class",
        class_section_id: "section-1",
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "other-class",
        class_section_id: "section-2",
        is_published: true,
        available_from: null,
        available_until: null,
      },
      {
        quiz_id: "expired",
        class_section_id: null,
        is_published: true,
        available_from: null,
        available_until: "2020-01-01T00:00:00.000Z",
      },
    ]);

    const result = await assignedQuizIds(db, {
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

    expect(result).toEqual(["grade-wide", "current-class"]);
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
