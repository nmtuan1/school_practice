interface ParticipationStudent {
  id: string;
  grade: number;
  classSectionId: string;
}

interface ParticipationAssignment {
  quizId: string;
  grade: number;
  classSectionId: string | null;
}

interface ParticipationQuiz {
  id: string;
  grade: number;
  subject: string;
  title: string;
}

interface ParticipationAttempt {
  userId: string;
  quizId: string;
}

export interface QuizParticipationInput {
  students: ParticipationStudent[];
  assignments: ParticipationAssignment[];
  quizzes: ParticipationQuiz[];
  attempts: ParticipationAttempt[];
}

const COMPLETION_BUCKETS = [
  { id: "complete", label: "100% bộ đề" },
  { id: "high", label: "75–99% bộ đề" },
  { id: "medium", label: "50–74% bộ đề" },
  { id: "low", label: "1–49% bộ đề" },
  { id: "none", label: "0% bộ đề" },
] as const;

function completionBucket(completed: number, total: number): string {
  if (completed === 0) return "none";
  const ratio = completed / total;
  if (ratio >= 1) return "complete";
  if (ratio >= 0.75) return "high";
  if (ratio >= 0.5) return "medium";
  return "low";
}

function roundedPercent(numerator: number, denominator: number): number | null {
  return denominator > 0
    ? Math.round((numerator / denominator) * 1000) / 10
    : null;
}

export function buildQuizParticipationAnalytics(
  input: QuizParticipationInput,
) {
  const quizById = new Map(input.quizzes.map((quiz) => [quiz.id, quiz]));
  const assignmentsByGrade = new Map<number, ParticipationAssignment[]>();
  for (const assignment of input.assignments) {
    const items = assignmentsByGrade.get(assignment.grade) ?? [];
    items.push(assignment);
    assignmentsByGrade.set(assignment.grade, items);
  }

  const eligibleQuizzesByStudent = new Map<
    string,
    Map<string, Set<string>>
  >();
  const eligibleStudentsByQuiz = new Map<string, Set<string>>();
  for (const student of input.students) {
    const subjectQuizzes = new Map<string, Set<string>>();
    eligibleQuizzesByStudent.set(student.id, subjectQuizzes);
    for (const assignment of assignmentsByGrade.get(student.grade) ?? []) {
      if (
        assignment.classSectionId !== null &&
        assignment.classSectionId !== student.classSectionId
      ) {
        continue;
      }
      const quiz = quizById.get(assignment.quizId);
      if (!quiz || quiz.grade !== student.grade) continue;

      const quizIds = subjectQuizzes.get(quiz.subject) ?? new Set<string>();
      if (quizIds.has(quiz.id)) continue;
      quizIds.add(quiz.id);
      subjectQuizzes.set(quiz.subject, quizIds);

      const eligibleStudents = eligibleStudentsByQuiz.get(quiz.id) ?? new Set();
      eligibleStudents.add(student.id);
      eligibleStudentsByQuiz.set(quiz.id, eligibleStudents);
    }
  }

  const attemptedQuizzesByStudent = new Map<string, Set<string>>();
  const attemptedStudentsByQuiz = new Map<string, Set<string>>();
  for (const attempt of input.attempts) {
    const subjectQuizzes = eligibleQuizzesByStudent.get(attempt.userId);
    const quiz = quizById.get(attempt.quizId);
    if (!quiz || !subjectQuizzes?.get(quiz.subject)?.has(attempt.quizId)) {
      continue;
    }

    const studentQuizzes =
      attemptedQuizzesByStudent.get(attempt.userId) ?? new Set<string>();
    studentQuizzes.add(attempt.quizId);
    attemptedQuizzesByStudent.set(attempt.userId, studentQuizzes);

    const students = attemptedStudentsByQuiz.get(attempt.quizId) ?? new Set();
    students.add(attempt.userId);
    attemptedStudentsByQuiz.set(attempt.quizId, students);
  }

  const subjects = new Map<
    string,
    {
      quizSets: Map<string, ParticipationQuiz>;
      eligibleStudents: number;
      bucketCounts: Map<string, number>;
    }
  >();
  for (const [studentId, subjectQuizzes] of eligibleQuizzesByStudent) {
    for (const [subject, quizIds] of subjectQuizzes) {
      if (quizIds.size === 0) continue;
      const stats = subjects.get(subject) ?? {
        quizSets: new Map<string, ParticipationQuiz>(),
        eligibleStudents: 0,
        bucketCounts: new Map<string, number>(),
      };
      const completedCount = [...quizIds].filter((quizId) =>
        attemptedQuizzesByStudent.get(studentId)?.has(quizId),
      ).length;
      const bucketId = completionBucket(completedCount, quizIds.size);
      stats.eligibleStudents += 1;
      stats.bucketCounts.set(
        bucketId,
        (stats.bucketCounts.get(bucketId) ?? 0) + 1,
      );
      for (const quizId of quizIds) {
        const quiz = quizById.get(quizId);
        if (quiz) stats.quizSets.set(quizId, quiz);
      }
      subjects.set(subject, stats);
    }
  }

  return [...subjects.entries()]
    .map(([subject, stats]) => {
      const quizBreakdown = [...stats.quizSets.values()]
        .map((quiz) => {
          const eligibleStudents =
            eligibleStudentsByQuiz.get(quiz.id)?.size ?? 0;
          const studentsAttempted =
            attemptedStudentsByQuiz.get(quiz.id)?.size ?? 0;
          return {
            quizId: quiz.id,
            title: quiz.title,
            eligibleStudents,
            studentsAttempted,
            participationPct: roundedPercent(
              studentsAttempted,
              eligibleStudents,
            ),
          };
        })
        .sort(
          (first, second) =>
            (first.participationPct ?? -1) -
              (second.participationPct ?? -1) ||
            first.title.localeCompare(second.title, "vi"),
        );
      const coveredQuizSets = quizBreakdown.filter(
        (quiz) => quiz.studentsAttempted > 0,
      ).length;
      const quizSetCount = quizBreakdown.length;

      return {
        subject,
        quizSetCount,
        coveredQuizSets,
        uncoveredQuizSets: quizSetCount - coveredQuizSets,
        quizCoveragePct: roundedPercent(coveredQuizSets, quizSetCount),
        eligibleStudents: stats.eligibleStudents,
        studentCompletion: COMPLETION_BUCKETS.map((bucket) => {
          const students = stats.bucketCounts.get(bucket.id) ?? 0;
          return {
            bucket: bucket.id,
            label: bucket.label,
            students,
            percent: roundedPercent(students, stats.eligibleStudents),
          };
        }),
        quizBreakdown,
      };
    })
    .sort((first, second) => first.subject.localeCompare(second.subject, "vi"));
}
