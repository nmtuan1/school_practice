import { describe, expect, it } from "vitest";
import {
  answerForSubmission,
  answerLabel,
  buildLetterKeys,
  correctLabel,
  isCorrect,
  storedAnswerLabel,
} from "./answers";
import type { FillBlankQuestion, MultipleSelectQuestion } from "./types";

const letterQuestion: FillBlankQuestion = {
  id: "letter-answer",
  type: "fill_blank",
  prompt: "Điền tên riêng.",
  explanation: "",
  correctAnswer: "Ai Cập",
  keypad: "letter",
};

describe("letter keypad answers", () => {
  it("offers uppercase keys and requires correct capitalization", () => {
    const keys = buildLetterKeys(letterQuestion.correctAnswer, letterQuestion.id);

    expect(keys).toContain("A");
    expect(keys).toContain("C");
    expect(isCorrect(letterQuestion, "Ai Cập")).toBe(true);
    expect(isCorrect(letterQuestion, "ai Cập")).toBe(false);
  });
});

describe("multiple-select answers", () => {
  const question: MultipleSelectQuestion = {
    id: "multi-select",
    type: "multiple_select",
    prompt: "Chọn các đáp án đúng.",
    explanation: "",
    options: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "c", label: "C" },
    ],
    correctOptionIds: ["a", "c"],
  };

  it("accepts exactly the correct set regardless of selection order", () => {
    expect(isCorrect(question, JSON.stringify(["c", "a"]))).toBe(true);
    expect(isCorrect(question, JSON.stringify(["a"]))).toBe(false);
    expect(isCorrect(question, JSON.stringify(["a", "b", "c"]))).toBe(false);
    expect(isCorrect(question, JSON.stringify(["a", "a", "c"]))).toBe(false);
  });

  it("stores selected IDs while showing option labels in answer summaries", () => {
    const selected = JSON.stringify(["c", "a"]);
    const submitted = answerForSubmission(question, selected);

    expect(submitted).toBe(JSON.stringify(["a", "c"]));
    expect(answerLabel(question, selected)).toBe("A, C");
    expect(storedAnswerLabel(question, submitted)).toBe("A, C");
    expect(correctLabel(question)).toBe("A, C");
  });
});
