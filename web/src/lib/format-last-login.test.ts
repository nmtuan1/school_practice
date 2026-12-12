import { describe, expect, it } from "vitest";
import { formatLastLogin } from "./format-last-login";

describe("formatLastLogin", () => {
  it("formats timestamps in Vietnam time", () => {
    expect(formatLastLogin("2026-12-12T10:00:00.000Z")).toBe(
      "12/12/2026, 17:00 (GMT+7)",
    );
  });

  it("handles missing or invalid timestamps", () => {
    expect(formatLastLogin()).toBe("Chưa từng đăng nhập");
    expect(formatLastLogin("invalid")).toBe("Không xác định");
  });
});
