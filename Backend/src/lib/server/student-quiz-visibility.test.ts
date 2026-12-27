import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@hocvui/datatable/defaults";
import { isQuizVisibleToStudent } from "./student-quiz-visibility";
import type { AppSettings, Quiz } from "../types";

const settings: AppSettings = {
  ...DEFAULT_SETTINGS,
  enabledGrades: [1, 2],
  gradeSubjects: {
    ...DEFAULT_SETTINGS.gradeSubjects,
    2: { ...DEFAULT_SETTINGS.gradeSubjects[2], toan: true },
  },
};

const gradeTwoQuiz: Pick<Quiz, "id" | "grade" | "subject"> = {
  id: "grade-two-quiz",
  grade: 2,
  subject: "toan",
};

describe("isQuizVisibleToStudent", () => {
  it("shows published quizzes from other enabled grades for practice", () => {
    expect(
      isQuizVisibleToStudent(gradeTwoQuiz, 1, ["grade-one-assignment"], settings),
    ).toBe(true);
  });

  it("still requires current-grade quizzes to be assigned", () => {
    const gradeOneQuiz = { ...gradeTwoQuiz, id: "grade-one-quiz", grade: 1 };

    expect(
      isQuizVisibleToStudent(gradeOneQuiz, 1, ["grade-one-quiz"], settings),
    ).toBe(true);
    expect(
      isQuizVisibleToStudent(gradeOneQuiz, 1, [], settings),
    ).toBe(false);
  });

  it("hides quizzes for closed grades or disabled subjects", () => {
    const closedGradeQuiz = { ...gradeTwoQuiz, grade: 3 };
    const disabledSubjectQuiz = { ...gradeTwoQuiz, subject: "van-hoc" as const };

    expect(
      isQuizVisibleToStudent(closedGradeQuiz, 1, [], settings),
    ).toBe(false);
    expect(
      isQuizVisibleToStudent(disabledSubjectQuiz, 1, [], settings),
    ).toBe(false);
  });
});
