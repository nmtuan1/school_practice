import type { AppSettings, Quiz } from "../types";

export function isQuizVisibleToStudent(
  quiz: Pick<Quiz, "id" | "grade" | "subject">,
  assignedQuizGrades: ReadonlyMap<string, number>,
  settings: Pick<AppSettings, "enabledGrades" | "gradeSubjects">,
): boolean {
  if (
    !settings.enabledGrades.includes(quiz.grade) ||
    !settings.gradeSubjects[quiz.grade]?.[quiz.subject]
  ) {
    return false;
  }

  return assignedQuizGrades.get(quiz.id) === quiz.grade;
}
