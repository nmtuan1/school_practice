import { describe, expect, it } from "vitest";
import type { Quiz, QuizAttempt } from "./types";
import {
  buildUnresolvedWeakQuestionIdsByQuiz,
  buildWeakReviewQuestions,
} from "./weak-review";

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

function makeAttempt(
  id: string,
  userId: string,
  second: number,
  wrongQuestionIds: string[],
  answersSnapshot: Record<string, string>,
): QuizAttempt {
  return {
    id,
    userId,
    quizId: "math-1",
    grade: 1,
    subject: "toan",
    score: wrongQuestionIds.length === 0 ? 1 : 0,
    totalQuestions: 1,
    accuracyPct: wrongQuestionIds.length === 0 ? 100 : 0,
    starsEarned: 1,
    durationSeconds: 10,
    wrongQuestionIds,
    answersSnapshot,
    completedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString(),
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

describe("buildUnresolvedWeakQuestionIdsByQuiz", () => {
  const quizzes = [
    makeQuiz("math-1", "toan", 1, true, ["q1"]),
  ];

  it("removes a wrong question after two consecutive correct attempts", () => {
    const attempts = [
      makeAttempt("a5", "student", 5, [], { q1: "correct" }),
      makeAttempt("a4", "student", 4, [], { q1: "correct" }),
      makeAttempt("a3", "student", 3, ["q1"], { q1: "wrong" }),
      makeAttempt("a2", "student", 2, [], { q1: "correct" }),
      makeAttempt("a1", "student", 1, ["q1"], { q1: "wrong" }),
      makeAttempt("other-user", "other", 6, [], { q1: "correct" }),
    ];

    expect(
      buildUnresolvedWeakQuestionIdsByQuiz(
        attempts.slice(1, 5),
        quizzes,
        "student",
      ).get("math-1"),
    ).toEqual(new Set(["q1"]));
    expect(
      buildUnresolvedWeakQuestionIdsByQuiz(attempts, quizzes, "student"),
    ).toEqual(new Map());
  });

  it("adds a resolved question back after a later wrong attempt", () => {
    const attempts = [
      makeAttempt("a4", "student", 4, ["q1"], { q1: "wrong" }),
      makeAttempt("a3", "student", 3, [], { q1: "correct" }),
      makeAttempt("a2", "student", 2, [], { q1: "correct" }),
      makeAttempt("a1", "student", 1, ["q1"], { q1: "wrong" }),
    ];

    expect(
      buildUnresolvedWeakQuestionIdsByQuiz(attempts, quizzes, "student").get(
        "math-1",
      ),
    ).toEqual(new Set(["q1"]));
  });
});
