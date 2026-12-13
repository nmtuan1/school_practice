import type { QuizTrackingStatus } from "./types";

export interface TrackingSortStudent {
  fullName: string;
  status: QuizTrackingStatus;
  wrongQuestionIds?: string[];
}

function statusRank(student: TrackingSortStudent): number {
  if (student.status === "not_started") return 0;
  if (student.status === "in_progress") return 1;
  return student.wrongQuestionIds?.length ? 2 : 3;
}

export function sortTrackingStudents<T extends TrackingSortStudent>(
  students: T[],
): T[] {
  return [...students].sort((first, second) => {
    const rankDifference = statusRank(first) - statusRank(second);
    if (rankDifference !== 0) return rankDifference;

    if (statusRank(first) === 2) {
      const wrongDifference =
        (second.wrongQuestionIds?.length ?? 0) -
        (first.wrongQuestionIds?.length ?? 0);
      if (wrongDifference !== 0) return wrongDifference;
    }

    return first.fullName.localeCompare(second.fullName, "vi");
  });
}
