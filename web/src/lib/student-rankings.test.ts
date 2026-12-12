import { describe, expect, it } from "vitest";
import {
  buildClassRankings,
  sortStudentsByClassRank,
} from "./student-rankings";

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

  it("sorts students by class and then by rank, with stable name order for ties", () => {
    const students = [
      { id: "c", grade: 1, className: "1A", fullName: "Chi", totalStars: 5 },
      { id: "d", grade: 1, className: "1B", fullName: "Dung", totalStars: 20 },
      { id: "b", grade: 1, className: "1A", fullName: "Binh", totalStars: 10 },
      { id: "a", grade: 1, className: "1A", fullName: "An", totalStars: 10 },
      { id: "e", grade: 2, className: "2A", fullName: "Em", totalStars: 1 },
    ];
    const rankings = buildClassRankings(students);

    expect(
      sortStudentsByClassRank(students, rankings).map((student) => student.id),
    ).toEqual(["a", "b", "c", "d", "e"]);
  });
});
