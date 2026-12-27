import { describe, expect, it } from "vitest";
import {
  addDateDays,
  buildUsageAnalytics,
  usageAnalyticsCutoff,
  vietnamDateKey,
} from "./usage-analytics";

describe("usage analytics", () => {
  it("uses Vietnam local dates and handles date boundaries", () => {
    expect(vietnamDateKey(new Date("2026-01-01T16:59:59.000Z"))).toBe(
      "2026-01-01",
    );
    expect(vietnamDateKey(new Date("2026-01-01T17:00:00.000Z"))).toBe(
      "2026-01-02",
    );
    expect(addDateDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("cuts current-year activity off at now and past years at local day end", () => {
    const now = new Date("2026-12-27T07:18:17.777Z");
    expect(usageAnalyticsCutoff(now, "2027-06-30")).toEqual({
      endDate: "2026-12-27",
      asOf: "2026-12-27T07:18:17.777Z",
      isLive: true,
    });
    expect(usageAnalyticsCutoff(now, "2026-06-30")).toEqual({
      endDate: "2026-06-30",
      asOf: "2026-06-30T16:59:59.999Z",
      isLive: false,
    });
  });

  it("computes daily, rolling, cohort retention and class metrics", () => {
    const result = buildUsageAnalytics({
      today: "2026-01-31",
      rangeDays: 90,
      students: [
        { id: "a", classSectionId: "class-1", grade: 3, className: "3A" },
        { id: "b", classSectionId: "class-1", grade: 3, className: "3A" },
        { id: "c", classSectionId: "class-2", grade: 3, className: "3B" },
      ],
      classes: [
        { id: "class-1", grade: 3, className: "3A" },
        { id: "class-2", grade: 3, className: "3B" },
      ],
      attempts: [
        {
          userId: "a",
          classSectionId: "class-1",
          completedAt: "2026-01-01T02:00:00.000Z",
          score: 4,
          totalQuestions: 5,
        },
        {
          userId: "a",
          classSectionId: "class-1",
          completedAt: "2026-01-02T02:00:00.000Z",
          score: 5,
          totalQuestions: 5,
        },
        {
          userId: "a",
          classSectionId: "class-1",
          completedAt: "2026-01-08T02:00:00.000Z",
          score: 3,
          totalQuestions: 5,
        },
        {
          userId: "a",
          classSectionId: "class-1",
          completedAt: "2026-01-31T02:00:00.000Z",
          score: 5,
          totalQuestions: 5,
        },
        {
          userId: "b",
          classSectionId: "class-1",
          completedAt: "2026-01-31T02:00:00.000Z",
          score: 2,
          totalQuestions: 4,
        },
        {
          userId: "c",
          classSectionId: "class-2",
          completedAt: "2025-12-31T02:00:00.000Z",
          score: 1,
          totalQuestions: 2,
        },
        {
          userId: "outside",
          classSectionId: null,
          completedAt: "2026-01-31T02:00:00.000Z",
          score: 100,
          totalQuestions: 100,
        },
      ],
    });

    expect(result.totals).toEqual({
      students: 3,
      activeStudents: 3,
      attempts: 6,
      newUsers: 3,
      accuracyPct: 76.9,
      dau: 2,
      wau: 2,
      mau: 2,
    });
    expect(result.retention).toEqual([
      { day: 1, eligibleUsers: 2, returnedUsers: 1, ratePct: 50 },
      { day: 7, eligibleUsers: 2, returnedUsers: 1, ratePct: 50 },
      { day: 30, eligibleUsers: 2, returnedUsers: 1, ratePct: 50 },
    ]);
    expect(result.classes).toEqual([
      {
        id: "class-1",
        grade: 3,
        className: "3A",
        students: 2,
        activeStudents: 2,
        attempts: 5,
        accuracyPct: 79.2,
      },
      {
        id: "class-2",
        grade: 3,
        className: "3B",
        students: 1,
        activeStudents: 1,
        attempts: 1,
        accuracyPct: 50,
      },
    ]);
  });

  it("excludes retention cohorts without a complete observation day", () => {
    const result = buildUsageAnalytics({
      today: "2026-01-02",
      rangeDays: 30,
      students: [
        { id: "a", classSectionId: "class-1", grade: 3, className: "3A" },
      ],
      classes: [{ id: "class-1", grade: 3, className: "3A" }],
      attempts: [
        {
          userId: "a",
          classSectionId: "class-1",
          completedAt: "2026-01-02T02:00:00.000Z",
          score: 1,
          totalQuestions: 1,
        },
      ],
    });

    expect(result.retention).toEqual([
      { day: 1, eligibleUsers: 0, returnedUsers: 0, ratePct: null },
      { day: 7, eligibleUsers: 0, returnedUsers: 0, ratePct: null },
      { day: 30, eligibleUsers: 0, returnedUsers: 0, ratePct: null },
    ]);
  });
});
