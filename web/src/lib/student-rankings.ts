interface StudentForRanking {
  id: string;
  grade: number;
  className: string;
  totalStars: number;
}

export interface StudentLeaderboardEntry {
  id: string;
  fullName: string;
  avatarIcon: string;
  value: number;
  stars: number;
  completedQuizzes: number;
  attemptsCount: number;
  accuracyPct: number;
  studySeconds: number;
}

export interface StudentLeaderboards {
  stars: StudentLeaderboardEntry[];
  completedQuizzes: StudentLeaderboardEntry[];
  accuracy: StudentLeaderboardEntry[];
}

export interface WeeklyStudentLeaderboards {
  weekNumber: number;
  weekYear: number;
  startDate: string;
  endDate: string;
  leaderboards: StudentLeaderboards;
}

export interface ClassRank {
  rank: number;
  classSize: number;
}

export function sortStudentsByClassRank<
  T extends {
    id: string;
    grade: number;
    className: string;
    fullName: string;
  },
>(students: T[], rankings: ReadonlyMap<string, ClassRank>): T[] {
  return [...students].sort((first, second) => {
    const classOrder =
      first.grade - second.grade ||
      first.className.localeCompare(second.className, "vi", {
        numeric: true,
        sensitivity: "base",
      });
    if (classOrder !== 0) return classOrder;

    const rankOrder =
      (rankings.get(first.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
      (rankings.get(second.id)?.rank ?? Number.MAX_SAFE_INTEGER);
    return (
      rankOrder ||
      first.fullName.localeCompare(second.fullName, "vi") ||
      first.id.localeCompare(second.id)
    );
  });
}

export function buildClassRankings(
  students: StudentForRanking[],
): Map<string, ClassRank> {
  const classes = new Map<string, StudentForRanking[]>();

  for (const student of students) {
    const classKey = `${student.grade}:${student.className.trim().toUpperCase()}`;
    const classmates = classes.get(classKey) ?? [];
    classmates.push(student);
    classes.set(classKey, classmates);
  }

  const rankings = new Map<string, ClassRank>();
  for (const classmates of classes.values()) {
    for (const student of classmates) {
      rankings.set(student.id, {
        rank:
          1 +
          classmates.filter(
            (classmate) => classmate.totalStars > student.totalStars,
          ).length,
        classSize: classmates.length,
      });
    }
  }

  return rankings;
}
