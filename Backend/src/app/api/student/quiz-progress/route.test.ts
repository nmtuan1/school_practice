import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  upsert: vi.fn(),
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
    currentUser: async () => ({ id: "student-1", role: "student", grade: 1 }),
    errorResponse: (error: unknown) =>
      error instanceof MockApiError
        ? Response.json({ error: error.message }, { status: error.status })
        : Response.json({ error: "Internal error" }, { status: 500 }),
    readJson: async (request: Request) => request.json(),
  };
});

vi.mock("@/lib/server/supabase", () => ({
  getSupabase: () => ({
    from(table: string) {
      if (table === "quizzes") {
        const query = {
          select: () => query,
          eq: () => query,
          maybeSingle: async () => ({
            data: { id: "quiz-1", grade: 1 },
            error: null,
          }),
        };
        return query;
      }

      const updateQuery = {
        eq: () => updateQuery,
        select: () => updateQuery,
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return {
        update: () => updateQuery,
        upsert: mocks.upsert,
      };
    },
  }),
}));

vi.mock("@/lib/server/quiz-tracking", () => ({
  isMissingProgressColumnError: () => false,
}));

import { POST } from "./route";

describe("POST /api/student/quiz-progress", () => {
  beforeEach(() => {
    mocks.upsert.mockReset();
    mocks.upsert.mockResolvedValue({ error: null });
  });

  it("uses conflict-safe upsert when heartbeat has no existing session", async () => {
    const request = new Request(
      "http://localhost/api/student/quiz-progress",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizId: "quiz-1",
          action: "heartbeat",
          progressPct: 40,
        }),
      },
    );

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "student-1",
        quiz_id: "quiz-1",
        progress_pct: 40,
      }),
      {
        onConflict: "user_id,quiz_id",
        ignoreDuplicates: true,
      },
    );
  });
});
