import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  getSupabase: vi.fn(),
  quizRows: [{ id: "quiz-1" }, { id: "quiz-2" }],
  quizzes: {
    "quiz-1": {
      id: "quiz-1",
      grade: 1,
      subject: "toan",
      questions: [{ id: "question-1" }],
    },
    "quiz-2": {
      id: "quiz-2",
      grade: 2,
      subject: "toan",
      questions: [{ id: "question-2" }],
    },
  },
  attemptRows: [{ id: "attempt-1" }, { id: "attempt-2" }],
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
  assignedQuizGrades: async () =>
    new Map([
      ["quiz-1", 1],
      ["quiz-2", 2],
    ]),
  requireStudentAcademicContext: async () => ({
    academicYear: { id: "year-1" },
    classSection: { id: "section-1" },
    enrollment: { id: "enrollment-1" },
  }),
}));

vi.mock("@/lib/server/models", () => ({
  settingsFromRows: () => ({
    enabledGrades: [1, 2],
    gradeSubjects: { 1: { toan: true }, 2: { toan: true } },
  }),
  toAttempt: (row: unknown) => row,
  toQuiz: (row: { id: string }) =>
    mocks.quizzes[row.id as keyof typeof mocks.quizzes],
}));

vi.mock("@/lib/server/quiz-answers", () => ({
  isCorrectQuizAnswer: () => true,
}));

vi.mock("@/lib/server/supabase", () => ({
  getSupabase: () => {
    mocks.getSupabase();
    return {
      from(table: string) {
        if (table === "quizzes") {
          const query = {
            select: () => query,
            in: () => query,
            eq: () => query,
            then: (resolve: (result: unknown) => unknown) =>
              Promise.resolve({ data: mocks.quizRows, error: null }).then(resolve),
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
            in() {
              return this;
            },
            is: async () => ({ error: null }),
          }),
        };
      },
      rpc: mocks.rpc,
    };
  },
}));

vi.mock("@/lib/scoring", () => ({
  accuracyOf: () => 100,
  starsForAccuracy: () => 3,
}));

import { POST } from "./route";

const firstSubmissionId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const secondSubmissionId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function request(attempts: unknown[]) {
  return new Request("http://localhost/api/attempts/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ attempts }),
  });
}

function draft(submissionId: string, quizId: string, questionId: string) {
  return {
    submissionId,
    quizId,
    questionIds: [questionId],
    answersSnapshot: { [questionId]: "A" },
    durationSeconds: 10,
  };
}

describe("POST /api/attempts/batch", () => {
  beforeEach(() => {
    mocks.getSupabase.mockReset();
    mocks.rpc.mockReset().mockResolvedValue({
      data: mocks.attemptRows,
      error: null,
    });
  });

  it("rejects duplicate submission IDs before accessing the database", async () => {
    const response = await POST(
      request([
        draft(firstSubmissionId, "quiz-1", "question-1"),
        draft(firstSubmissionId.toUpperCase(), "quiz-2", "question-2"),
      ]),
    );

    expect(response.status).toBe(400);
    expect(mocks.getSupabase).not.toHaveBeenCalled();
  });

  it("passes one distinct submission ID per item to the batch RPC", async () => {
    const response = await POST(
      request([
        draft(firstSubmissionId, "quiz-1", "question-1"),
        draft(secondSubmissionId, "quiz-2", "question-2"),
      ]),
    );

    expect(response.status).toBe(201);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "record_quiz_attempt_batch",
      expect.objectContaining({
        p_user_id: "student-1",
        p_attempts: expect.arrayContaining([
          expect.objectContaining({ submission_id: firstSubmissionId }),
          expect.objectContaining({ submission_id: secondSubmissionId }),
        ]),
      }),
    );
    const rpcSubmissionIds = (
      mocks.rpc.mock.calls[0][1] as {
        p_attempts: { submission_id: string }[];
      }
    ).p_attempts.map((attempt) => attempt.submission_id);
    expect(rpcSubmissionIds).toEqual([
      firstSubmissionId,
      secondSubmissionId,
    ]);
    expect(await response.json()).toEqual({ attempts: mocks.attemptRows });
  });

  it("rejects an item whose submission ID belongs to another quiz", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "P0001",
        message: "Submission ID already used for a different quiz",
      },
    });

    const response = await POST(
      request([draft(firstSubmissionId, "quiz-1", "question-1")]),
    );

    expect(response.status).toBe(409);
  });

  it("preserves each submission ID when falling back to individual RPC calls", async () => {
    mocks.rpc
      .mockResolvedValueOnce({
        data: null,
        error: { code: "PGRST202", message: "Batch function unavailable" },
      })
      .mockResolvedValueOnce({
        data: [mocks.attemptRows[0]],
        error: null,
      });

    const response = await POST(
      request([draft(firstSubmissionId, "quiz-1", "question-1")]),
    );

    expect(response.status).toBe(201);
    expect(mocks.rpc).toHaveBeenNthCalledWith(
      2,
      "record_quiz_attempt",
      expect.objectContaining({ p_submission_id: firstSubmissionId }),
    );
  });
});
