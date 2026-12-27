import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@hocvui/datatable/defaults";
import { SUBJECT_CODES } from "./types";
import { isSubjectAvailableForGrade, SUBJECT_GROUPS } from "./subjects";

describe("subject grade availability", () => {
  it("keeps grade-specific subjects within their intended school levels", () => {
    expect(isSubjectAvailableForGrade("van-hoc", 5)).toBe(false);
    expect(isSubjectAvailableForGrade("van-hoc", 6)).toBe(true);
    expect(isSubjectAvailableForGrade("sinh-hoc", 5)).toBe(false);
    expect(isSubjectAvailableForGrade("sinh-hoc", 6)).toBe(true);
    expect(isSubjectAvailableForGrade("dao-duc", 5)).toBe(true);
    expect(isSubjectAvailableForGrade("dao-duc", 6)).toBe(false);
    expect(isSubjectAvailableForGrade("gdcd", 5)).toBe(false);
    expect(isSubjectAvailableForGrade("gdcd", 6)).toBe(true);
    expect(isSubjectAvailableForGrade("cong-nghe", 2)).toBe(false);
    expect(isSubjectAvailableForGrade("cong-nghe", 3)).toBe(true);
    expect(isSubjectAvailableForGrade("ky-thuat", 3)).toBe(false);
    expect(isSubjectAvailableForGrade("ky-thuat", 4)).toBe(true);
  });

  it("places every subject in exactly one settings group", () => {
    const groupedSubjects = SUBJECT_GROUPS.flatMap((group) => group.subjectIds);
    expect([...groupedSubjects].sort()).toEqual([...SUBJECT_CODES].sort());
  });

  it("defaults each added subject on only in its intended grade range", () => {
    expect(DEFAULT_SETTINGS.gradeSubjects[1]["dao-duc"]).toBe(true);
    expect(DEFAULT_SETTINGS.gradeSubjects[1].gdcd).toBe(false);
    expect(DEFAULT_SETTINGS.gradeSubjects[1]["am-nhac"]).toBe(true);
    expect(DEFAULT_SETTINGS.gradeSubjects[1]["van-hoc"]).toBe(false);
    expect(DEFAULT_SETTINGS.gradeSubjects[6]["van-hoc"]).toBe(true);
    expect(DEFAULT_SETTINGS.gradeSubjects[6].gdcd).toBe(true);
    expect(DEFAULT_SETTINGS.gradeSubjects[6]["sinh-hoc"]).toBe(true);
  });
});
