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
  it("allows another enabled grade only when assigned for that grade", () => {
    expect(
      isQuizVisibleToStudent(
        gradeTwoQuiz,
        new Map([["grade-two-quiz", 2]]),
        settings,
      ),
    ).toBe(true);
    expect(
      isQuizVisibleToStudent(
        gradeTwoQuiz,
        new Map([["grade-two-quiz", 1]]),
        settings,
      ),
    ).toBe(false);
  });

  it("still requires current-grade quizzes to be assigned", () => {
    const gradeOneQuiz = { ...gradeTwoQuiz, id: "grade-one-quiz", grade: 1 };

    expect(
      isQuizVisibleToStudent(
        gradeOneQuiz,
        new Map([["grade-one-quiz", 1]]),
        settings,
      ),
    ).toBe(true);
    expect(
      isQuizVisibleToStudent(gradeOneQuiz, new Map(), settings),
    ).toBe(false);
  });

  it("requires a matching assignment grade for every quiz", () => {
    const gradeOneQuiz = { ...gradeTwoQuiz, grade: 1 };

    expect(
      isQuizVisibleToStudent(
        gradeOneQuiz,
        new Map([["grade-one-quiz", 2]]),
        settings,
      ),
    ).toBe(false);
    expect(
      isQuizVisibleToStudent(gradeOneQuiz, new Map(), settings),
    ).toBe(false);
  });

  it("hides quizzes for closed grades or disabled subjects", () => {
    const closedGradeQuiz = { ...gradeTwoQuiz, grade: 3 };
    const disabledSubjectQuiz = { ...gradeTwoQuiz, subject: "van-hoc" as const };

    expect(
      isQuizVisibleToStudent(closedGradeQuiz, new Map(), settings),
    ).toBe(false);
    expect(
      isQuizVisibleToStudent(disabledSubjectQuiz, new Map(), settings),
    ).toBe(false);
  });
});
