import { describe, expect, it, vi } from "vitest";

vi.mock("./auth", () => ({
  ApiError: class ApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  },
}));

vi.mock("./models", () => ({
  questionFromDatabase: (value: unknown) => value,
}));

import { validateQuizQuestions } from "./quiz-validation";

const validQuestion = {
  id: "question-1",
  type: "multiple_choice",
  prompt: "Choose an answer",
  explanation: "",
  options: [
    { id: "option-a", label: "A" },
    { id: "option-b", label: "B" },
  ],
  correctOptionId: "option-a",
} as const;

describe("quiz question validation", () => {
  it("accepts valid question sets and rejects duplicate question IDs", () => {
    expect(validateQuizQuestions([validQuestion])).toHaveLength(1);
    expect(() =>
      validateQuizQuestions([validQuestion, { ...validQuestion }]),
    ).toThrow(/Danh sách câu hỏi/);
  });

  it("rejects incomplete multiple-choice data and empty sets", () => {
    expect(() =>
      validateQuizQuestions([
        {
          ...validQuestion,
          options: [{ id: "only-option", label: "A" }],
        },
      ]),
    ).toThrow(/Danh sách câu hỏi/);
    expect(() => validateQuizQuestions([])).toThrow(/từ 1 đến 50/);
  });

  it("accepts multi-select questions only with valid correct options", () => {
    const multiSelectQuestion = {
      ...validQuestion,
      type: "multiple_select",
      correctOptionIds: ["option-a", "option-b"],
    };
    expect(validateQuizQuestions([multiSelectQuestion])).toHaveLength(1);

    expect(() =>
      validateQuizQuestions([{ ...multiSelectQuestion, correctOptionIds: [] }]),
    ).toThrow(/Danh sách câu hỏi/);
    expect(() =>
      validateQuizQuestions([
        { ...multiSelectQuestion, correctOptionIds: ["missing-option"] },
      ]),
    ).toThrow(/Danh sách câu hỏi/);
  });
});
