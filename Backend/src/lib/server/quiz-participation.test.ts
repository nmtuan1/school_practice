import { describe, expect, it } from "vitest";
import { buildQuizParticipationAnalytics } from "./quiz-participation";

describe("quiz participation analytics", () => {
  it("counts assigned quiz sets and student completion once per set", () => {
    const result = buildQuizParticipationAnalytics({
      students: [
        { id: "a", grade: 1, classSectionId: "class-a" },
        { id: "b", grade: 1, classSectionId: "class-a" },
        { id: "c", grade: 1, classSectionId: "class-b" },
        { id: "d", grade: 2, classSectionId: "class-c" },
      ],
      assignments: [
        { quizId: "math-1", grade: 1, classSectionId: null },
        { quizId: "math-2", grade: 1, classSectionId: "class-a" },
        { quizId: "math-3", grade: 1, classSectionId: "class-b" },
        { quizId: "math-1", grade: 1, classSectionId: "class-a" },
        { quizId: "english-1", grade: 2, classSectionId: null },
        { quizId: "math-4", grade: 1, classSectionId: "unselected-class" },
      ],
      quizzes: [
        { id: "math-1", grade: 1, subject: "toan", title: "Toán 1" },
        { id: "math-2", grade: 1, subject: "toan", title: "Toán 2" },
        { id: "math-3", grade: 1, subject: "toan", title: "Toán 3" },
        { id: "math-4", grade: 1, subject: "toan", title: "Toán 4" },
        {
          id: "english-1",
          grade: 2,
          subject: "tieng-anh",
          title: "English 1",
        },
      ],
      attempts: [
        { userId: "a", quizId: "math-1" },
        { userId: "a", quizId: "math-1" },
        { userId: "a", quizId: "math-2" },
        { userId: "b", quizId: "math-1" },
        { userId: "d", quizId: "english-1" },
        { userId: "outside", quizId: "math-1" },
      ],
    });

    expect(result).toEqual([
      {
        subject: "tieng-anh",
        quizSetCount: 1,
        coveredQuizSets: 1,
        uncoveredQuizSets: 0,
        quizCoveragePct: 100,
        eligibleStudents: 1,
        studentCompletion: [
          { bucket: "complete", label: "100% bộ đề", students: 1, percent: 100 },
          { bucket: "high", label: "75–99% bộ đề", students: 0, percent: 0 },
          { bucket: "medium", label: "50–74% bộ đề", students: 0, percent: 0 },
          { bucket: "low", label: "1–49% bộ đề", students: 0, percent: 0 },
          { bucket: "none", label: "0% bộ đề", students: 0, percent: 0 },
        ],
        quizBreakdown: [
          {
            quizId: "english-1",
            title: "English 1",
            eligibleStudents: 1,
            studentsAttempted: 1,
            participationPct: 100,
          },
        ],
      },
      {
        subject: "toan",
        quizSetCount: 3,
        coveredQuizSets: 2,
        uncoveredQuizSets: 1,
        quizCoveragePct: 66.7,
        eligibleStudents: 3,
        studentCompletion: [
          { bucket: "complete", label: "100% bộ đề", students: 1, percent: 33.3 },
          { bucket: "high", label: "75–99% bộ đề", students: 0, percent: 0 },
          { bucket: "medium", label: "50–74% bộ đề", students: 1, percent: 33.3 },
          { bucket: "low", label: "1–49% bộ đề", students: 0, percent: 0 },
          { bucket: "none", label: "0% bộ đề", students: 1, percent: 33.3 },
        ],
        quizBreakdown: [
          {
            quizId: "math-3",
            title: "Toán 3",
            eligibleStudents: 1,
            studentsAttempted: 0,
            participationPct: 0,
          },
          {
            quizId: "math-2",
            title: "Toán 2",
            eligibleStudents: 2,
            studentsAttempted: 1,
            participationPct: 50,
          },
          {
            quizId: "math-1",
            title: "Toán 1",
            eligibleStudents: 3,
            studentsAttempted: 2,
            participationPct: 66.7,
          },
        ],
      },
    ]);
  });

  it("returns no subject data when the filtered students have no assigned quizzes", () => {
    expect(
      buildQuizParticipationAnalytics({
        students: [{ id: "a", grade: 1, classSectionId: "class-a" }],
        assignments: [],
        quizzes: [],
        attempts: [],
      }),
    ).toEqual([]);
  });
});
