import { describe, expect, it } from "vitest";
import {
  buildWeeklyStudentLeaderboards,
  buildStudentLeaderboards,
  type LeaderboardAttemptRow,
  type LeaderboardStudentRow,
} from "./student-leaderboards";

const students: LeaderboardStudentRow[] = [
  { id: "a", full_name: "An", avatar_icon: "🐼", total_stars: 12 },
  { id: "b", full_name: "Bình", avatar_icon: "🦊", total_stars: 18 },
  { id: "c", full_name: "Chi", avatar_icon: "🐯", total_stars: 12 },
  { id: "d", full_name: "Dũng", avatar_icon: "🐸", total_stars: 0 },
];

const attempts: LeaderboardAttemptRow[] = [
  { user_id: "a", quiz_id: "quiz-1", score: 4, total_questions: 5, stars_earned: 1, duration_seconds: 60, completed_at: "2026-12-21T00:00:00Z" },
  { user_id: "a", quiz_id: "quiz-1", score: 5, total_questions: 5, stars_earned: 1, duration_seconds: 60, completed_at: "2026-12-21T00:00:00Z" },
  { user_id: "a", quiz_id: "quiz-2", score: 0, total_questions: 2, stars_earned: 0, duration_seconds: 60, completed_at: "2026-12-21T00:00:00Z" },
  { user_id: "b", quiz_id: "quiz-1", score: 3, total_questions: 4, stars_earned: 1, duration_seconds: 60, completed_at: "2026-12-21T00:00:00Z" },
  { user_id: "c", quiz_id: "quiz-2", score: 9, total_questions: 10, stars_earned: 2, duration_seconds: 60, completed_at: "2026-12-21T00:00:00Z" },
  { user_id: "d", quiz_id: "quiz-3", score: 1, total_questions: 2, stars_earned: 0, duration_seconds: 60, completed_at: "2026-12-21T00:00:00Z" },
];

describe("buildStudentLeaderboards", () => {
  it("ranks stars, unique completed quizzes, and weighted accuracy independently", () => {
    expect(buildStudentLeaderboards(students, attempts)).toEqual({
      stars: [
        { id: "b", fullName: "Bình", avatarIcon: "🦊", value: 18, stars: 18, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 75, studySeconds: 60 },
        { id: "a", fullName: "An", avatarIcon: "🐼", value: 12, stars: 12, completedQuizzes: 2, attemptsCount: 3, accuracyPct: 75, studySeconds: 180 },
        { id: "c", fullName: "Chi", avatarIcon: "🐯", value: 12, stars: 12, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 90, studySeconds: 60 },
      ],
      completedQuizzes: [
        { id: "a", fullName: "An", avatarIcon: "🐼", value: 2, stars: 12, completedQuizzes: 2, attemptsCount: 3, accuracyPct: 75, studySeconds: 180 },
        { id: "b", fullName: "Bình", avatarIcon: "🦊", value: 1, stars: 18, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 75, studySeconds: 60 },
        { id: "c", fullName: "Chi", avatarIcon: "🐯", value: 1, stars: 12, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 90, studySeconds: 60 },
      ],
      accuracy: [
        { id: "c", fullName: "Chi", avatarIcon: "🐯", value: 90, stars: 12, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 90, studySeconds: 60 },
        { id: "a", fullName: "An", avatarIcon: "🐼", value: 75, stars: 12, completedQuizzes: 2, attemptsCount: 3, accuracyPct: 75, studySeconds: 180 },
        { id: "b", fullName: "Bình", avatarIcon: "🦊", value: 75, stars: 18, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 75, studySeconds: 60 },
      ],
    });
  });

  it("omits students without a score for that leaderboard", () => {
    const leaderboards = buildStudentLeaderboards(
      [{ id: "new", full_name: "Bạn mới", avatar_icon: "🦁", total_stars: 0 }],
      [],
    );

    expect(leaderboards).toEqual({
      stars: [],
      completedQuizzes: [],
      accuracy: [],
    });
  });

  it("uses completed quiz count to break ties in displayed accuracy", () => {
    const leaderboards = buildStudentLeaderboards(
      [
        { id: "a", full_name: "Bình", avatar_icon: "🐼", total_stars: 1 },
        { id: "b", full_name: "An", avatar_icon: "🦊", total_stars: 1 },
      ],
      [
        {
          user_id: "a",
          quiz_id: "quiz-a",
          score: 895,
          total_questions: 1000,
          stars_earned: 1,
          duration_seconds: 0,
          completed_at: "2026-12-21T00:00:00Z",
        },
        {
          user_id: "a",
          quiz_id: "quiz-b",
          score: 179,
          total_questions: 200,
          stars_earned: 1,
          duration_seconds: 0,
          completed_at: "2026-12-21T00:00:00Z",
        },
        {
          user_id: "b",
          quiz_id: "quiz-b",
          score: 896,
          total_questions: 1000,
          stars_earned: 1,
          duration_seconds: 0,
          completed_at: "2026-12-21T00:00:00Z",
        },
      ],
    );

    expect(leaderboards.accuracy).toEqual([
      { id: "a", fullName: "Bình", avatarIcon: "🐼", value: 90, stars: 1, completedQuizzes: 2, attemptsCount: 2, accuracyPct: 90, studySeconds: 0 },
      { id: "b", fullName: "An", avatarIcon: "🦊", value: 90, stars: 1, completedQuizzes: 1, attemptsCount: 1, accuracyPct: 90, studySeconds: 0 },
    ]);
  });

  it("ranks only Monday-through-Sunday attempts in Vietnam time", () => {
    const weekly = buildWeeklyStudentLeaderboards(
      students,
      [
        {
          user_id: "a",
          quiz_id: "quiz-1",
          score: 2,
          total_questions: 4,
          stars_earned: 1,
          duration_seconds: 60,
          completed_at: "2026-12-20T17:00:00Z",
        },
        {
          user_id: "a",
          quiz_id: "quiz-1",
          score: 3,
          total_questions: 4,
          stars_earned: 2,
          duration_seconds: 60,
          completed_at: "2026-12-27T16:59:59Z",
        },
        {
          user_id: "a",
          quiz_id: "quiz-2",
          score: 4,
          total_questions: 4,
          stars_earned: 3,
          duration_seconds: 60,
          completed_at: "2026-12-27T17:00:00Z",
        },
        {
          user_id: "b",
          quiz_id: "quiz-2",
          score: 8,
          total_questions: 10,
          stars_earned: 2,
          duration_seconds: 60,
          completed_at: "2026-12-27T10:00:00Z",
        },
        {
          user_id: "c",
          quiz_id: "quiz-3",
          score: 3,
          total_questions: 3,
          stars_earned: 3,
          duration_seconds: 60,
          completed_at: "2026-12-22T10:00:00Z",
        },
      ],
      new Date("2026-12-27T16:59:59Z"),
    );

    expect(weekly).toMatchObject({
      weekNumber: 52,
      weekYear: 2026,
      startDate: "2026-12-21",
      endDate: "2026-12-27",
    });
    expect(weekly.leaderboards.stars.map(({ id, value }) => [id, value])).toEqual([
      ["a", 3],
      ["c", 3],
      ["b", 2],
    ]);
    expect(
      weekly.leaderboards.completedQuizzes.map(({ id, value }) => [id, value]),
    ).toEqual([
      ["a", 1],
      ["b", 1],
      ["c", 1],
    ]);
    expect(weekly.leaderboards.accuracy.map(({ id, value }) => [id, value])).toEqual([
      ["c", 100],
      ["b", 80],
      ["a", 63],
    ]);
  });

  it("uses ISO week numbering when the current week crosses a year boundary", () => {
    expect(
      buildWeeklyStudentLeaderboards(
        [],
        [],
        new Date("2027-01-01T12:00:00Z"),
      ),
    ).toMatchObject({
      weekNumber: 53,
      weekYear: 2026,
      startDate: "2026-12-28",
      endDate: "2027-01-03",
    });
  });
});
