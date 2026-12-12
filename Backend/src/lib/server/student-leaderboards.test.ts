import { describe, expect, it } from "vitest";
import {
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
  { user_id: "a", quiz_id: "quiz-1", score: 4, total_questions: 5 },
  { user_id: "a", quiz_id: "quiz-1", score: 5, total_questions: 5 },
  { user_id: "a", quiz_id: "quiz-2", score: 0, total_questions: 2 },
  { user_id: "b", quiz_id: "quiz-1", score: 3, total_questions: 4 },
  { user_id: "c", quiz_id: "quiz-2", score: 9, total_questions: 10 },
  { user_id: "d", quiz_id: "quiz-3", score: 1, total_questions: 2 },
];

describe("buildStudentLeaderboards", () => {
  it("ranks stars, unique completed quizzes, and weighted accuracy independently", () => {
    expect(buildStudentLeaderboards(students, attempts)).toEqual({
      stars: [
        { id: "b", fullName: "Bình", avatarIcon: "🦊", value: 18 },
        { id: "a", fullName: "An", avatarIcon: "🐼", value: 12 },
        { id: "c", fullName: "Chi", avatarIcon: "🐯", value: 12 },
      ],
      completedQuizzes: [
        { id: "a", fullName: "An", avatarIcon: "🐼", value: 2 },
        { id: "b", fullName: "Bình", avatarIcon: "🦊", value: 1 },
        { id: "c", fullName: "Chi", avatarIcon: "🐯", value: 1 },
      ],
      accuracy: [
        { id: "c", fullName: "Chi", avatarIcon: "🐯", value: 90 },
        { id: "a", fullName: "An", avatarIcon: "🐼", value: 75 },
        { id: "b", fullName: "Bình", avatarIcon: "🦊", value: 75 },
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
        { user_id: "a", quiz_id: "quiz-a", score: 895, total_questions: 1000 },
        { user_id: "a", quiz_id: "quiz-b", score: 179, total_questions: 200 },
        { user_id: "b", quiz_id: "quiz-b", score: 896, total_questions: 1000 },
      ],
    );

    expect(leaderboards.accuracy).toEqual([
      { id: "a", fullName: "Bình", avatarIcon: "🐼", value: 90 },
      { id: "b", fullName: "An", avatarIcon: "🦊", value: 90 },
    ]);
  });
});
