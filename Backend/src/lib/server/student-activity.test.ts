import { describe, expect, it } from "vitest";
import {
  aggregateStudentAttempts,
  summarizeStudentActivity,
} from "./student-activity";

describe("student activity summaries", () => {
  it("counts attempts and unique quizzes and computes weighted accuracy", () => {
    const firstPage = aggregateStudentAttempts([
      {
        user_id: "student-1",
        quiz_id: "quiz-1",
        score: 3,
        total_questions: 5,
      },
      {
        user_id: "student-2",
        quiz_id: "quiz-2",
        score: 1,
        total_questions: 2,
      },
    ]);
    const allPages = aggregateStudentAttempts(
      [
        {
          user_id: "student-1",
          quiz_id: "quiz-1",
          score: 5,
          total_questions: 5,
        },
        {
          user_id: "student-1",
          quiz_id: "quiz-3",
          score: 0,
          total_questions: 2,
        },
      ],
      firstPage,
    );

    expect(summarizeStudentActivity(allPages)).toEqual([
      {
        userId: "student-1",
        attemptsCount: 3,
        completedQuizzesCount: 2,
        accuracyPct: 67,
      },
      {
        userId: "student-2",
        attemptsCount: 1,
        completedQuizzesCount: 1,
        accuracyPct: 50,
      },
    ]);
  });

  it("uses a null percentage when a student has no question totals", () => {
    const activity = aggregateStudentAttempts([
      {
        user_id: "student-1",
        quiz_id: "quiz-1",
        score: 0,
        total_questions: 0,
      },
    ]);

    expect(summarizeStudentActivity(activity)[0]?.accuracyPct).toBeNull();
  });
});
