import { beforeEach, describe, expect, it, vi } from "vitest";

const mockState = vi.hoisted(() => ({
  role: "admin" as "admin" | "teacher" | "student",
  token: "",
  mustChangePassword: false,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => (mockState.token ? { value: mockState.token } : undefined),
  }),
}));

vi.mock("./supabase", () => ({
  getSupabase: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "user-1",
              username: "test-user",
              full_name: "Test User",
              avatar_icon: "🦁",
              grade: 1,
              class_name: "1A",
              role: mockState.role,
              total_stars: 0,
              is_active: true,
              must_change_password: mockState.mustChangePassword,
              last_login_at: null,
              created_at: "2026-01-01T00:00:00.000Z",
            },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));

import {
  adminUser,
  ApiError,
  createSession,
  currentUser,
  staffUser,
} from "./auth";

describe("role guards", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET =
      "test-session-secret-with-at-least-32-bytes";
    mockState.role = "admin";
    mockState.token = createSession("user-1", false).token;
    mockState.mustChangePassword = false;
  });

  it("allows only admins through adminUser", async () => {
    await expect(adminUser()).resolves.toMatchObject({ role: "admin" });

    for (const role of ["teacher", "student"] as const) {
      mockState.role = role;
      await expect(adminUser()).rejects.toMatchObject({
        status: 403,
        message: "Bạn không có quyền thực hiện thao tác này.",
      });
    }
  });

  it("continues to allow both staff roles through staffUser", async () => {
    await expect(staffUser()).resolves.toMatchObject({ role: "admin" });

    mockState.role = "teacher";
    await expect(staffUser()).resolves.toMatchObject({ role: "teacher" });

    mockState.role = "student";
    await expect(staffUser()).rejects.toMatchObject({ status: 403 });
  });

  it("requires a valid session before checking the role", async () => {
    mockState.token = "";

    await expect(adminUser()).rejects.toBeInstanceOf(ApiError);
    await expect(adminUser()).rejects.toMatchObject({ status: 401 });
  });

  it("restricts temporary-password users to the password-change flow", async () => {
    mockState.mustChangePassword = true;

    await expect(currentUser()).rejects.toMatchObject({ status: 403 });
    await expect(staffUser()).rejects.toMatchObject({ status: 403 });
    await expect(currentUser(true)).resolves.toMatchObject({
      mustChangePassword: true,
    });
  });
});
