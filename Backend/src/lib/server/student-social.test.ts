import { describe, expect, it } from "vitest";
import {
  canMessageStudentClassmate,
  isValidStudentSocialSessionId,
  normalizeStudentSocialMessage,
} from "./student-social";

const activeStudent = {
  role: "student",
  grade: 3,
  className: "3A",
  isActive: true,
};

describe("student social access and message validation", () => {
  it("only allows active students in the same grade and class to message", () => {
    expect(
      canMessageStudentClassmate(activeStudent, {
        ...activeStudent,
        className: "3A",
      }),
    ).toBe(true);
    expect(
      canMessageStudentClassmate(activeStudent, {
        ...activeStudent,
        className: "3B",
      }),
    ).toBe(false);
    expect(
      canMessageStudentClassmate(activeStudent, {
        ...activeStudent,
        grade: 4,
      }),
    ).toBe(false);
    expect(
      canMessageStudentClassmate(activeStudent, {
        ...activeStudent,
        role: "teacher",
      }),
    ).toBe(false);
    expect(
      canMessageStudentClassmate(activeStudent, {
        ...activeStudent,
        isActive: false,
      }),
    ).toBe(false);
  });

  it("trims message text and rejects empty or overlong messages", () => {
    expect(normalizeStudentSocialMessage("  Xin chào!  ")).toBe("Xin chào!");
    expect(normalizeStudentSocialMessage(" \n ")).toBeNull();
    expect(normalizeStudentSocialMessage("😀".repeat(201))).toBeNull();
    expect(normalizeStudentSocialMessage("😀".repeat(200))).toBe(
      "😀".repeat(200),
    );
    expect(normalizeStudentSocialMessage(123)).toBeNull();
  });

  it("accepts valid session UUIDs and rejects malformed identifiers", () => {
    expect(
      isValidStudentSocialSessionId("c26bc967-9445-48d4-9aa9-fbc89886af6d"),
    ).toBe(true);
    expect(isValidStudentSocialSessionId("not-a-session-id")).toBe(false);
  });
});
