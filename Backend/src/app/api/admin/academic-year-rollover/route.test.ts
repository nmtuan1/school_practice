import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock("@/lib/server/auth", () => ({
  ApiError: class MockApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  },
  adminUser: async () => ({ id: "admin-1", role: "admin" }),
  errorResponse: (error: unknown) =>
    error instanceof Error
      ? Response.json({ error: error.message }, { status: 500 })
      : Response.json({ error: "Internal error" }, { status: 500 }),
  readJson: async (request: Request) => request.json(),
}));

vi.mock("@/lib/server/supabase", () => ({
  getSupabase: () => ({ rpc: mocks.rpc }),
}));

import { POST } from "./route";

function request(body: Record<string, unknown>) {
  return new Request("http://localhost/api/admin/academic-year-rollover", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/admin/academic-year-rollover", () => {
  beforeEach(() => {
    mocks.rpc.mockReset();
    mocks.rpc.mockResolvedValue({ data: [], error: null });
  });

  it("defaults grade and current-year updates to opt-in false", async () => {
    const response = await POST(
      request({
        sourceAcademicYearId: "year-1",
        targetAcademicYearId: "year-2",
        entries: [{ userId: "student-1", grade: 2, className: "2A" }],
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "rollover_student_enrollments",
      expect.objectContaining({
        p_update_user_grade: false,
        p_set_target_current: false,
      }),
    );
  });

  it("accepts explicit opt-in for both updates", async () => {
    const response = await POST(
      request({
        sourceAcademicYearId: "year-1",
        targetAcademicYearId: "year-2",
        entries: [{ userId: "student-1", grade: 2, className: "2A" }],
        updateUserGrade: true,
        setTargetCurrent: true,
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith(
      "rollover_student_enrollments",
      expect.objectContaining({
        p_update_user_grade: true,
        p_set_target_current: true,
      }),
    );
  });
});
