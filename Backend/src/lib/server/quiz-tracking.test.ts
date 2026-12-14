import { describe, expect, it } from "vitest";
import {
  buildQuizTrackingStudent,
  isMissingProgressColumnError,
  type TrackingSessionRow,
} from "./quiz-tracking";

const now = new Date("2026-12-13T15:00:00Z");

describe("quiz tracking status", () => {
  it("recognizes missing progress column errors", () => {
    expect(isMissingProgressColumnError({ code: "PGRST204" })).toBe(true);
    expect(isMissingProgressColumnError({ code: "42703" })).toBe(true);
    expect(
      isMissingProgressColumnError({
        code: "PGRST100",
        message: "column progress_pct does not exist",
      }),
    ).toBe(true);
    expect(isMissingProgressColumnError({ code: "PGRST100" })).toBe(false);
  });

  it("prioritizes a completed attempt", () => {
    expect(
      buildQuizTrackingStudent(
        "student-1",
        {
          id: "attempt-1",
          user_id: "student-1",
          completed_at: "2026-12-13T14:50:00Z",
          duration_seconds: 95,
          score: 7,
          total_questions: 10,
          wrong_question_ids: ["q2", "q9"],
          answers_snapshot: { q2: "wrong" },
        },
        undefined,
        now,
      ),
    ).toMatchObject({
      status: "completed",
      attemptId: "attempt-1",
      durationSeconds: 95,
      score: 7,
      totalQuestions: 10,
      wrongQuestionIds: ["q2", "q9"],
    });
  });

  it("marks a recent session as in progress", () => {
    const session: TrackingSessionRow = {
      user_id: "student-1",
      status: "in_progress",
      started_at: "2026-12-13T14:55:00Z",
      last_seen_at: "2026-12-13T14:59:30Z",
      progress_pct: 60,
      completed_at: null,
    };
    expect(
      buildQuizTrackingStudent("student-1", undefined, session, now),
    ).toMatchObject({
      status: "in_progress",
      startedAt: session.started_at,
      progressPct: 60,
    });
  });

  it("marks stale sessions as not started", () => {
    const session: TrackingSessionRow = {
      user_id: "student-1",
      status: "in_progress",
      started_at: "2026-12-13T14:00:00Z",
      last_seen_at: "2026-12-13T14:50:00Z",
      progress_pct: 20,
      completed_at: null,
    };
    expect(
      buildQuizTrackingStudent("student-1", undefined, session, now),
    ).toEqual({ studentId: "student-1", status: "not_started" });
  });
});
