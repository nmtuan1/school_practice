import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "admin" as "admin" | "teacher",
  quizOwner: "teacher-1" as string | null,
  deleteResult: "deleted" as string,
  rpc: vi.fn(),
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
    staffUser: async () => ({ id: "teacher-1", role: mocks.role }),
    readJson: async () => ({}),
    errorResponse: (error: unknown) =>
      error instanceof MockApiError
        ? Response.json({ error: error.message }, { status: error.status })
        : Response.json({ error: "Internal error" }, { status: 500 }),
  };
});

vi.mock("@/lib/server/supabase", () => ({
  getSupabase: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: "quiz-1", created_by: mocks.quizOwner },
            error: null,
          }),
        }),
      }),
    }),
    rpc: mocks.rpc,
  }),
}));

vi.mock("@/lib/server/models", () => ({
  questionToDatabase: vi.fn(),
  toQuiz: vi.fn(),
}));

vi.mock("@/lib/server/quiz-validation", () => ({
  validateQuizQuestions: vi.fn(),
}));

import { DELETE } from "./route";

describe("DELETE /api/admin/quizzes/[quizId]", () => {
  beforeEach(() => {
    mocks.role = "admin";
    mocks.quizOwner = "teacher-1";
    mocks.deleteResult = "deleted";
    mocks.rpc.mockReset().mockImplementation(async () => ({
      data: mocks.deleteResult,
      error: null,
    }));
  });

  it("deletes a quiz and its assignments through the database operation", async () => {
    const response = await DELETE(
      new Request("http://localhost/api/admin/quizzes/quiz-1"),
      { params: Promise.resolve({ quizId: "quiz-1" }) },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith("delete_quiz_if_unused", {
      p_quiz_id: "quiz-1",
    });
  });

  it("retains the existing protection for quizzes with attempts", async () => {
    mocks.deleteResult = "has_attempts";

    const response = await DELETE(
      new Request("http://localhost/api/admin/quizzes/quiz-1"),
      { params: Promise.resolve({ quizId: "quiz-1" }) },
    );

    expect(response.status).toBe(409);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });

  it("continues to reject teachers who do not own the quiz", async () => {
    mocks.role = "teacher";
    mocks.quizOwner = "teacher-2";

    const response = await DELETE(
      new Request("http://localhost/api/admin/quizzes/quiz-1"),
      { params: Promise.resolve({ quizId: "quiz-1" }) },
    );

    expect(response.status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
