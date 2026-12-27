import type { AppSettings, Quiz } from "../types";

export function isQuizVisibleToStudent(
  quiz: Pick<Quiz, "id" | "grade" | "subject">,
  currentGrade: number,
  assignedQuizIds: string[] | null,
  settings: Pick<AppSettings, "enabledGrades" | "gradeSubjects">,
): boolean {
  if (
    !settings.enabledGrades.includes(quiz.grade) ||
    !settings.gradeSubjects[quiz.grade]?.[quiz.subject]
  ) {
    return false;
  }

  return (
    quiz.grade !== currentGrade ||
    assignedQuizIds === null ||
    assignedQuizIds.includes(quiz.id)
  );
}
