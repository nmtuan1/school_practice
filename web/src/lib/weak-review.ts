import type { Question, Quiz, SubjectId } from "./types";

export interface WeakReviewQuestion {
  quiz: Quiz;
  question: Question;
}

export function buildWeakReviewQuestions(
  quizzes: Quiz[],
  subject: SubjectId,
  grade: number,
  wrongQuestionIdsByQuiz: ReadonlyMap<string, ReadonlySet<string>>,
): WeakReviewQuestion[] {
  return quizzes
    .filter(
      (quiz) =>
        quiz.subject === subject && quiz.grade === grade && quiz.isPublished,
    )
    .flatMap((quiz) =>
      quiz.questions
        .filter((question) =>
          wrongQuestionIdsByQuiz.get(quiz.id)?.has(question.id),
        )
        .map((question) => ({ quiz, question })),
    );
}
