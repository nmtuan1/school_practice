import type { Question } from "../types";

export function isCorrectQuizAnswer(
  question: Question,
  answer: string | undefined,
): boolean {
  if (answer === undefined) return false;
  if (question.type === "matching") {
    let matches: unknown;
    try {
      matches = JSON.parse(answer);
    } catch {
      return false;
    }
    if (
      typeof matches !== "object" ||
      matches === null ||
      Array.isArray(matches)
    ) {
      return false;
    }
    const selected = matches as Record<string, unknown>;
    return (
      Object.keys(selected).length === question.pairs.length &&
      question.pairs.every((pair) => selected[pair.left] === pair.right)
    );
  }
  if (question.type === "multiple_choice") {
    const option = question.options.find(
      (item) => item.label.trim().toLowerCase() === answer.trim().toLowerCase(),
    );
    return option?.id === question.correctOptionId;
  }
  if (question.type === "multiple_select") {
    let selectedOptionIds: unknown;
    try {
      selectedOptionIds = JSON.parse(answer);
    } catch {
      return false;
    }
    if (
      !Array.isArray(selectedOptionIds) ||
      !selectedOptionIds.every((optionId) => typeof optionId === "string") ||
      new Set(selectedOptionIds).size !== selectedOptionIds.length
    ) {
      return false;
    }
    const selected = new Set(selectedOptionIds);
    return (
      selected.size === question.correctOptionIds.length &&
      question.correctOptionIds.every((optionId) => selected.has(optionId))
    );
  }
  if (question.type === "true_false") {
    const normalised = answer.trim().toLowerCase();
    return question.correct
      ? normalised === "đúng" || normalised === "true"
      : normalised === "sai" || normalised === "false";
  }
  if (question.keypad === "letter") {
    return question.correctAnswer.trim() === answer.trim();
  }
  return (
    question.correctAnswer.trim().toLowerCase() === answer.trim().toLowerCase()
  );
}
