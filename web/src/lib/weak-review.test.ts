import { describe, expect, it } from "vitest";
import type { Quiz } from "./types";
import { buildWeakReviewQuestions } from "./weak-review";

function makeQuiz(
  id: string,
  subject: Quiz["subject"],
  grade: number,
  isPublished: boolean,
  questionIds: string[],
): Quiz {
  return {
    id,
    grade,
    subject,
    topic: "Ôn tập",
    title: id,
    questions: questionIds.map((questionId) => ({
      id: questionId,
      type: "true_false",
      prompt: questionId,
      correct: true,
      explanation: "",
    })),
    questionCount: questionIds.length,
    sortOrder: 1,
    isPublished,
    createdAt: "",
  };
}

describe("buildWeakReviewQuestions", () => {
  it("collects every wrong question from published quizzes in the subject", () => {
    const quizzes = [
      makeQuiz("math-1", "toan", 1, true, ["wrong-1", "right-1"]),
      makeQuiz("math-2", "toan", 1, true, ["wrong-2"]),
      makeQuiz("math-hidden", "toan", 1, false, ["wrong-hidden"]),
      makeQuiz("grade-2", "toan", 2, true, ["wrong-grade"]),
      makeQuiz("other-subject", "tieng-viet", 1, true, ["wrong-other"]),
    ];

    expect(
      buildWeakReviewQuestions(
        quizzes,
        "toan",
        1,
        new Map([
          [
            "math-1",
            new Set(["wrong-1", "wrong-hidden", "wrong-grade", "wrong-other"]),
          ],
          ["math-2", new Set(["wrong-2"])],
        ]),
      ).map(({ quiz, question }) => `${quiz.id}:${question.id}`),
    ).toEqual(["math-1:wrong-1", "math-2:wrong-2"]);
  });

  it("keeps question IDs scoped to their source quiz", () => {
    const quizzes = [
      makeQuiz("math-1", "toan", 1, true, ["shared-id"]),
      makeQuiz("math-2", "toan", 1, true, ["shared-id"]),
    ];

    expect(
      buildWeakReviewQuestions(
        quizzes,
        "toan",
        1,
        new Map([["math-1", new Set(["shared-id"])]]),
      ).map(({ quiz }) => quiz.id),
    ).toEqual(["math-1"]);
  });
});
