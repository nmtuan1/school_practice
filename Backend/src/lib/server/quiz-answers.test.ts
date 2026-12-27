import { describe, expect, it } from "vitest";
import { isCorrectQuizAnswer } from "./quiz-answers";
import type { FillBlankQuestion, MultipleSelectQuestion } from "../types";

const letterQuestion: FillBlankQuestion = {
  id: "letter-answer",
  type: "fill_blank",
  prompt: "Điền tên riêng.",
  explanation: "",
  correctAnswer: "Ai Cập",
  keypad: "letter",
};

describe("isCorrectQuizAnswer", () => {
  it("requires all and only the selected multiple-choice answers", () => {
    const question: MultipleSelectQuestion = {
      id: "multi-select",
      type: "multiple_select",
      prompt: "Choose every correct answer.",
      explanation: "",
      options: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
        { id: "c", label: "C" },
      ],
      correctOptionIds: ["a", "c"],
    };

    expect(isCorrectQuizAnswer(question, JSON.stringify(["c", "a"]))).toBe(true);
    expect(isCorrectQuizAnswer(question, JSON.stringify(["a"]))).toBe(false);
    expect(isCorrectQuizAnswer(question, JSON.stringify(["a", "b", "c"]))).toBe(
      false,
    );
    expect(isCorrectQuizAnswer(question, JSON.stringify(["a", "a", "c"]))).toBe(
      false,
    );
    expect(isCorrectQuizAnswer(question, "not-json")).toBe(false);
  });

  it("requires exact capitalization for letter-keypad answers", () => {
    expect(isCorrectQuizAnswer(letterQuestion, "Ai Cập")).toBe(true);
    expect(isCorrectQuizAnswer(letterQuestion, "ai Cập")).toBe(false);
    expect(isCorrectQuizAnswer(letterQuestion, "Ai cập")).toBe(false);
  });
});
