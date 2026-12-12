import { describe, expect, it } from "vitest";
import { buildClassRankings } from "./student-rankings";

describe("buildClassRankings", () => {
  it("ranks students only against classmates in the same grade and class", () => {
    const rankings = buildClassRankings([
      { id: "a", grade: 1, className: "1A", totalStars: 5 },
      { id: "b", grade: 1, className: "1A", totalStars: 10 },
      { id: "c", grade: 1, className: "1B", totalStars: 20 },
      { id: "d", grade: 2, className: "1A", totalStars: 15 },
    ]);

    expect(rankings.get("a")).toEqual({ rank: 2, classSize: 2 });
    expect(rankings.get("b")).toEqual({ rank: 1, classSize: 2 });
    expect(rankings.get("c")).toEqual({ rank: 1, classSize: 1 });
    expect(rankings.get("d")).toEqual({ rank: 1, classSize: 1 });
  });

  it("gives students with equal stars the same rank", () => {
    const rankings = buildClassRankings([
      { id: "a", grade: 1, className: "1A", totalStars: 10 },
      { id: "b", grade: 1, className: "1A", totalStars: 10 },
      { id: "c", grade: 1, className: "1A", totalStars: 5 },
    ]);

    expect(rankings.get("a")).toEqual({ rank: 1, classSize: 3 });
    expect(rankings.get("b")).toEqual({ rank: 1, classSize: 3 });
    expect(rankings.get("c")).toEqual({ rank: 3, classSize: 3 });
  });
});
