import type { Question, Quiz, QuizAttempt, SubjectId } from "./types";

export interface WeakReviewQuestion {
  quiz: Quiz;
  question: Question;
}

const REQUIRED_CORRECT_STREAK = 2;

interface WeakQuestionProgress {
  consecutiveCorrectAnswers: number;
  needsReview: boolean;
}

export function buildUnresolvedWeakQuestionIdsByQuiz(
  attempts: readonly QuizAttempt[],
  quizzes: readonly Quiz[],
  userId: string,
): Map<string, Set<string>> {
  const questionsByQuiz = new Map(
    quizzes
      .filter((quiz) => quiz.isPublished)
      .map(
        (quiz) =>
          [quiz.id, new Set(quiz.questions.map((question) => question.id))] as const,
      ),
  );
  const progressByQuiz = new Map<
    string,
    Map<string, WeakQuestionProgress>
  >();
  const orderedAttempts = attempts
    .map((attempt, index) => ({ attempt, index }))
    .filter(
      ({ attempt }) =>
        attempt.userId === userId && questionsByQuiz.has(attempt.quizId),
    )
    .sort(
      (first, second) =>
        first.attempt.completedAt.localeCompare(second.attempt.completedAt) ||
        second.index - first.index,
    );

  for (const { attempt } of orderedAttempts) {
    const validQuestionIds = questionsByQuiz.get(attempt.quizId);
    if (!validQuestionIds) continue;

    const quizProgress = progressByQuiz.get(attempt.quizId) ?? new Map();
    progressByQuiz.set(attempt.quizId, quizProgress);
    const wrongQuestionIds = new Set(
      attempt.wrongQuestionIds.filter((id) => validQuestionIds.has(id)),
    );

    for (const questionId of wrongQuestionIds) {
      const progress = quizProgress.get(questionId) ?? {
        consecutiveCorrectAnswers: 0,
        needsReview: true,
      };
      progress.consecutiveCorrectAnswers = 0;
      progress.needsReview = true;
      quizProgress.set(questionId, progress);
    }

    for (const questionId of Object.keys(attempt.answersSnapshot ?? {})) {
      if (wrongQuestionIds.has(questionId) || !validQuestionIds.has(questionId)) {
        continue;
      }
      const progress = quizProgress.get(questionId);
      if (!progress?.needsReview) continue;

      progress.consecutiveCorrectAnswers += 1;
      if (progress.consecutiveCorrectAnswers >= REQUIRED_CORRECT_STREAK) {
        progress.needsReview = false;
      }
    }
  }

  const unresolvedByQuiz = new Map<string, Set<string>>();
  for (const [quizId, quizProgress] of progressByQuiz) {
    const unresolved = new Set(
      [...quizProgress]
        .filter(([, progress]) => progress.needsReview)
        .map(([questionId]) => questionId),
    );
    if (unresolved.size > 0) unresolvedByQuiz.set(quizId, unresolved);
  }
  return unresolvedByQuiz;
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
