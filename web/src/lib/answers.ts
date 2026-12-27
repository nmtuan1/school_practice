import type { AnswerValue, Question } from "./types";

export function normaliseAnswer(value: string) {
  return value.trim().toLowerCase();
}

export function parseMultipleSelectAnswer(
  answer: AnswerValue | null,
): string[] {
  if (typeof answer !== "string") return [];
  try {
    const selected: unknown = JSON.parse(answer);
    return Array.isArray(selected) &&
      selected.every((optionId) => typeof optionId === "string")
      ? selected
      : [];
  } catch {
    return [];
  }
}

export function isCorrect(question: Question, answer: AnswerValue): boolean {
  if (question.type === "multiple_choice")
    return answer === question.correctOptionId;
  if (question.type === "multiple_select") {
    const selected = parseMultipleSelectAnswer(answer);
    const selectedIds = new Set(selected);
    return (
      selected.length === question.correctOptionIds.length &&
      selectedIds.size === selected.length &&
      question.correctOptionIds.every((optionId) => selectedIds.has(optionId))
    );
  }
  if (question.type === "true_false") return answer === question.correct;
  if (question.type === "matching") {
    const matches = parseMatchingAnswer(answer);
    return (
      Object.keys(matches).length === question.pairs.length &&
      question.pairs.every((pair) => matches[pair.left] === pair.right)
    );
  }
  if (question.keypad === "letter") {
    return String(answer).trim() === question.correctAnswer.trim();
  }
  return normaliseAnswer(String(answer)) === normaliseAnswer(question.correctAnswer);
}

export function parseMatchingAnswer(
  answer: AnswerValue | null,
): Record<string, string> {
  if (typeof answer !== "string") return {};
  try {
    const value: unknown = JSON.parse(answer);
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(value).filter(
        ([key, item]) => key.length > 0 && typeof item === "string",
      ),
    );
  } catch {
    return {};
  }
}

export function answerLabel(
  question: Question,
  answer: AnswerValue | null,
): string {
  if (answer === null || answer === "") return "Chưa chọn";
  if (question.type === "multiple_choice") {
    return question.options.find((o) => o.id === answer)?.label ?? String(answer);
  }
  if (question.type === "multiple_select") {
    const selectedIds = new Set(parseMultipleSelectAnswer(answer));
    return (
      question.options
        .filter((option) => selectedIds.has(option.id))
        .map((option) => option.label)
        .join(", ") || "Chưa chọn"
    );
  }
  if (question.type === "true_false") return answer ? "Đúng" : "Sai";
  if (question.type === "matching") {
    return question.pairs
      .map((pair) => `${pair.left} → ${pair.right}`)
      .join("; ");
  }
  return String(answer);
}

export function answerForSubmission(
  question: Question,
  answer: AnswerValue | null,
): string {
  if (question.type === "matching") {
    return JSON.stringify(parseMatchingAnswer(answer));
  }
  if (question.type === "multiple_select") {
    const selectedIds = new Set(parseMultipleSelectAnswer(answer));
    return JSON.stringify(
      question.options
        .filter((option) => selectedIds.has(option.id))
        .map((option) => option.id),
    );
  }
  return answerLabel(question, answer);
}

export function storedAnswerLabel(
  question: Question,
  answer: string | undefined,
): string {
  if (!answer) return "—";
  if (question.type === "multiple_select") {
    const selectedIds = new Set(parseMultipleSelectAnswer(answer));
    return (
      question.options
        .filter((option) => selectedIds.has(option.id))
        .map((option) => option.label)
        .join(", ") || answer
    );
  }
  if (question.type !== "matching") return answer;
  const matches = parseMatchingAnswer(answer);
  return question.pairs
    .map((pair) => `${pair.left} → ${matches[pair.left] ?? "Chưa ghép"}`)
    .join("; ");
}

export function correctLabel(question: Question): string {
  if (question.type === "multiple_choice") {
    return (
      question.options.find((o) => o.id === question.correctOptionId)?.label ?? "—"
    );
  }
  if (question.type === "multiple_select") {
    const correctOptionIds = new Set(question.correctOptionIds);
    return question.options
      .filter((option) => correctOptionIds.has(option.id))
      .map((option) => option.label)
      .join(", ");
  }
  if (question.type === "true_false") return question.correct ? "Đúng" : "Sai";
  if (question.type === "matching") {
    return question.pairs
      .map((pair) => `${pair.left} → ${pair.right}`)
      .join("; ");
  }
  return question.correctAnswer;
}

/** Letter keypad keys: the answer letters plus deterministic distractors. */
export function buildLetterKeys(answer: string, id: string): string[] {
  const target = answer.replace(/\s+/g, "");
  const alphabet = [
    "a", "ă", "â", "b", "c", "d", "đ", "e", "ê", "g", "h", "i", "k", "l",
    "m", "n", "o", "ô", "ơ", "p", "q", "r", "s", "t", "u", "ư", "v", "x", "y",
  ];
  const pool = alphabet.flatMap((letter) => [letter, letter.toUpperCase()]);
  const keys = [...new Set(target.split(""))];
  for (const ch of pool) {
    if (keys.length >= 9) break;
    if (!keys.includes(ch)) keys.push(ch);
  }
  const seed = id.split("").reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return keys.sort(
    (a, b) =>
      ((a.charCodeAt(0) * 31 + seed) % 17) - ((b.charCodeAt(0) * 31 + seed) % 17),
  );
}

export const OPTION_LETTERS = ["A", "B", "C", "D"];
