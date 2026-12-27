import { ApiError } from "./auth";
import { questionFromDatabase } from "./models";
import { isAllowedQuizImageUrl } from "./quiz-images";
import type { Question } from "@/lib/types";

export function validateQuizQuestions(value: unknown): Question[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) {
    throw new ApiError("Đề cần có từ 1 đến 50 câu hỏi.", 400);
  }

  let questions: Question[];
  try {
    questions = value.map(questionFromDatabase);
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? error.message : "Dữ liệu câu hỏi không hợp lệ.",
      400,
    );
  }

  const questionIds = questions.map((question) => question.id);
  if (
    questions.some(
      (question) =>
        question.prompt.trim().length < 5 ||
        question.explanation.length > 2000 ||
        (question.imageUrl !== undefined &&
          !isAllowedQuizImageUrl(question.imageUrl)) ||
        (question.type === "multiple_choice" &&
          (question.options.length < 2 ||
            question.options.some((option) => !option.label.trim()) ||
            new Set(question.options.map((option) => option.id)).size !==
              question.options.length)) ||
        (question.type === "multiple_select" &&
          (question.options.length < 2 ||
            question.options.some(
              (option) => !option.id.trim() || !option.label.trim(),
            ) ||
            new Set(question.options.map((option) => option.id)).size !==
              question.options.length ||
            question.correctOptionIds.length === 0 ||
            new Set(question.correctOptionIds).size !==
              question.correctOptionIds.length ||
            question.correctOptionIds.some(
              (optionId) =>
                !question.options.some((option) => option.id === optionId),
            ))),
    ) ||
    new Set(questionIds).size !== questionIds.length
  ) {
    throw new ApiError(
      "Danh sách câu hỏi hoặc đường dẫn ảnh chưa hợp lệ.",
      400,
    );
  }

  return questions;
}
