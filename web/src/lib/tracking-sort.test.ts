import { describe, expect, it } from "vitest";
import { sortTrackingStudents } from "./tracking-sort";

describe("tracking student sorting", () => {
  it("orders not started, in progress, wrong attempts, then perfect attempts", () => {
    const sorted = sortTrackingStudents([
      { fullName: "Hoàn hảo", status: "completed", wrongQuestionIds: [] },
      { fullName: "Sai ít", status: "completed", wrongQuestionIds: ["q1"] },
      { fullName: "Đang làm", status: "in_progress" },
      { fullName: "Sai nhiều", status: "completed", wrongQuestionIds: ["q1", "q2"] },
      { fullName: "Chưa làm", status: "not_started" },
    ]);

    expect(sorted.map((student) => student.fullName)).toEqual([
      "Chưa làm",
      "Đang làm",
      "Sai nhiều",
      "Sai ít",
      "Hoàn hảo",
    ]);
  });
});
