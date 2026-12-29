import { describe, expect, it } from "vitest";
import {
  matchingTeacherQuizSections,
  type QuizClassAssignment,
  type TeacherClassAssignment,
} from "./teacher-scope";

const teacherAssignments: TeacherClassAssignment[] = [
  { classSectionId: "section-a", academicYearId: "year-a", grade: 4 },
  { classSectionId: "section-b", academicYearId: "year-a", grade: 4 },
  { classSectionId: "section-c", academicYearId: "year-b", grade: 5 },
];

describe("teacher quiz class scope", () => {
  it("limits a grade-wide quiz assignment to the teacher's assigned sections", () => {
    const quizAssignments: QuizClassAssignment[] = [
      { academicYearId: "year-a", grade: 4, classSectionId: null },
    ];

    expect(
      matchingTeacherQuizSections(teacherAssignments, quizAssignments, 4),
    ).toEqual(["section-a", "section-b"]);
  });

  it("does not grant access for another section, year, or grade", () => {
    const quizAssignments: QuizClassAssignment[] = [
      {
        academicYearId: "year-a",
        grade: 4,
        classSectionId: "unassigned-section",
      },
      {
        academicYearId: "year-c",
        grade: 4,
        classSectionId: "section-a",
      },
      {
        academicYearId: "year-a",
        grade: 5,
        classSectionId: null,
      },
    ];

    expect(
      matchingTeacherQuizSections(teacherAssignments, quizAssignments),
    ).toEqual([]);
  });

  it("allows only the specific assigned class for a class-scoped assignment", () => {
    const quizAssignments: QuizClassAssignment[] = [
      {
        academicYearId: "year-a",
        grade: 4,
        classSectionId: "section-b",
      },
    ];

    expect(
      matchingTeacherQuizSections(teacherAssignments, quizAssignments),
    ).toEqual(["section-b"]);
  });
});
