import { describe, expect, it } from "vitest";
import { buildLetterKeys, isCorrect } from "./answers";
import type { FillBlankQuestion } from "./types";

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
