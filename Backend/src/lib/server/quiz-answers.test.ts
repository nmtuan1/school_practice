import { describe, expect, it } from "vitest";
import { isCorrectQuizAnswer } from "./quiz-answers";
import type { FillBlankQuestion } from "../types";

const letterQuestion: FillBlankQuestion = {
  id: "letter-answer",
  type: "fill_blank",
  prompt: "Điền tên riêng.",
  explanation: "",
  correctAnswer: "Ai Cập",
  keypad: "letter",
};

describe("isCorrectQuizAnswer", () => {
  it("requires exact capitalization for letter-keypad answers", () => {
    expect(isCorrectQuizAnswer(letterQuestion, "Ai Cập")).toBe(true);
    expect(isCorrectQuizAnswer(letterQuestion, "ai Cập")).toBe(false);
    expect(isCorrectQuizAnswer(letterQuestion, "Ai cập")).toBe(false);
  });
});
