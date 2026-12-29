import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  quiz: {
    id: "quiz-1",
    grade: 1,
    subject: "toan",
    questions: [{ id: "question-1" }],
  },
  attempt: { id: "attempt-1", quiz_id: "quiz-1" },
  existingAttempt: null as { id: string; quiz_id: string } | null,
}));

vi.mock("@/lib/server/auth", () => {
  class MockApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  }

  return {
    ApiError: MockApiError,
    currentUser: async () => ({ id: "student-1", role: "student" }),
    readJson: async (request: Request) => request.json(),
    errorResponse: (error: unknown) =>
      error instanceof MockApiError
        ? Response.json({ error: error.message }, { status: error.status })
        : Response.json({ error: "Internal error" }, { status: 500 }),
  };
});

vi.mock("@/lib/server/academic-years", () => ({
  assignedQuizGrades: async () => new Map([["quiz-1", 1]]),
  requireStudentAcademicContext: async () => ({
    academicYear: { id: "year-1" },
    classSection: { id: "section-1" },
    enrollment: { id: "enrollment-1" },
  }),
}));

vi.mock("@/lib/server/models", () => ({
  settingsFromRows: () => ({
    enabledGrades: [1],
    gradeSubjects: { 1: { toan: true } },
  }),
  toAttempt: (row: unknown) => row,
  toQuiz: () => mocks.quiz,
}));

vi.mock("@/lib/server/quiz-answers", () => ({
  isCorrectQuizAnswer: () => true,
}));

vi.mock("@/lib/server/supabase", () => ({
  getSupabase: () => ({
    from(table: string) {
      if (table === "quiz_attempts") {
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({
            data: mocks.existingAttempt,
            error: null,
          }),
        };
        return query;
      }
      if (table === "quizzes") {
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({ data: { id: "quiz-1" }, error: null }),
        };
        return query;
      }
      if (table === "app_settings") {
        const query = {
          select: () => query,
          then: (resolve: (result: unknown) => unknown) =>
            Promise.resolve({ data: [], error: null }).then(resolve),
        };
        return query;
      }
      if (table === "quiz_tracking_sessions") {
        return { upsert: async () => ({ error: null }) };
      }
      return {
        update: () => ({
          eq() {
            return this;
          },
          is: async () => ({ error: null }),
        }),
      };
    },
    rpc: mocks.rpc,
  }),
}));

vi.mock("@/lib/scoring", () => ({
  accuracyOf: () => 100,
  starsForAccuracy: () => 3,
}));

import { POST } from "./route";

const submissionId = "11111111-1111-4111-8111-111111111111";

function request(body: Record<string, unknown>) {
  return new Request("http://localhost/api/attempts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/attempts", () => {
  beforeEach(() => {
    mocks.existingAttempt = null;
    mocks.rpc.mockReset().mockResolvedValue({
      data: [mocks.attempt],
      error: null,
    });
  });

  it("requires a valid submission ID before accessing the database", async () => {
    const response = await POST(
      request({
        quizId: "quiz-1",
        questionIds: ["question-1"],
        answersSnapshot: {},
        durationSeconds: 10,
      }),
    );

    expect(response.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("passes the submission ID to the transactional RPC", async () => {
    const response = await POST(
      request({
        submissionId,
        quizId: "quiz-1",
        questionIds: ["question-1"],
        answersSnapshot: { "question-1": "A" },
        durationSeconds: 10,
      }),
    );

    expect(response.status).toBe(201);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "record_quiz_attempt",
      expect.objectContaining({
        p_user_id: "student-1",
        p_quiz_id: "quiz-1",
        p_submission_id: submissionId,
      }),
    );
  });

  it("returns an existing same-quiz attempt without calling the RPC again", async () => {
    mocks.existingAttempt = { id: "attempt-1", quiz_id: "quiz-1" };

    const response = await POST(
      request({
        submissionId,
        quizId: "quiz-1",
        questionIds: ["question-1"],
        answersSnapshot: { "question-1": "A" },
        durationSeconds: 10,
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ attempt: mocks.existingAttempt });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects a stored submission ID when it belongs to another quiz", async () => {
    mocks.existingAttempt = { id: "attempt-1", quiz_id: "quiz-2" };

    const response = await POST(
      request({
        submissionId,
        quizId: "quiz-1",
        questionIds: ["question-1"],
        answersSnapshot: { "question-1": "A" },
        durationSeconds: 10,
      }),
    );

    expect(response.status).toBe(409);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects a submission ID already used for another quiz", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "P0001",
        message: "Submission ID already used for a different quiz",
      },
    });

    const response = await POST(
      request({
        submissionId,
        quizId: "quiz-1",
        questionIds: ["question-1"],
        answersSnapshot: { "question-1": "A" },
        durationSeconds: 10,
      }),
    );

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Mã gửi kết quả này đã được dùng cho một bộ đề khác.",
    });
  });
});
