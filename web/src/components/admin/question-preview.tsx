"use client";

import Image from "next/image";
import { useState } from "react";
import { Check } from "lucide-react";
import { correctLabel } from "@/lib/answers";
import type { Question } from "@/lib/types";
import type { SubjectMeta } from "@/lib/subjects";

const LETTERS = ["A", "B", "C", "D"];

export function QuestionPreview({
  question,
  index,
  total,
  subject,
  grade,
}: {
  question: Question | null;
  index: number;
  total: number;
  subject: SubjectMeta;
  grade: number;
}) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const isEnglish = subject.id === "tieng-anh";
  const copy = isEnglish
    ? {
        grade: `Grade ${grade}`,
        question: "Question",
        emptyPrompt: "Your question will appear here",
        true: "True",
        false: "False",
        answer: "Your answer",
        numberKeypad: "Number keypad",
        letterKeypad: "Letter keypad",
        correctAnswer: "Correct answer",
        imageError: "Could not load image:",
        hint: "Hint",
        explanation: "Explanation",
      }
    : {
        grade: `Lớp ${grade}`,
        question: "Câu",
        emptyPrompt: "Câu hỏi của bé sẽ hiện ở đây",
        true: "Đúng",
        false: "Sai",
        answer: "Đáp án của bé",
        numberKeypad: "Bàn phím số",
        letterKeypad: "Bàn phím chữ",
        correctAnswer: "Đáp án đúng",
        imageError: "Không thể tải ảnh:",
        hint: "Gợi ý",
        explanation: "Giải thích",
      };

  return (
    <div className="rounded-card border border-ink/8 bg-white p-4 shadow-lift">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-ink/55">
          <span aria-hidden>{subject.emoji}</span>
          {isEnglish ? "English" : subject.name} · {copy.grade}
        </span>
        <span className="num text-[11.5px] font-bold text-ink/45">
          {copy.question} {index + 1} / {total}
        </span>
      </div>

      <p className="mt-2.5 text-[15px] leading-snug font-extrabold">
        {question?.prompt || copy.emptyPrompt}
      </p>

      {question?.imageUrl && failedImageUrl !== question.imageUrl ? (
        <Image
          src={question.imageUrl}
          alt={question.prompt}
          width={420}
          height={180}
          unoptimized
          className="mt-2.5 max-h-[140px] w-full rounded-xl border border-ink/8 bg-sheet object-contain"
          onError={() => setFailedImageUrl(question.imageUrl ?? null)}
        />
      ) : question?.stage ? (
        <div className="mt-2.5 flex min-h-[62px] items-center justify-center rounded-xl border border-ink/8 bg-sheet px-2 py-2 text-[20px]">
          {question.stage}
        </div>
      ) : question?.imageUrl ? (
        <p role="alert" className="mt-2.5 rounded-xl bg-[#fdeeef] px-3 py-2 text-[12px] font-semibold text-err">
          {copy.imageError} {question.imageUrl}
        </p>
      ) : null}

      {question?.type === "multiple_choice" ||
      question?.type === "multiple_select" ? (
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {question.options.map((option, i) => {
            const correct =
              question.type === "multiple_choice"
                ? option.id === question.correctOptionId
                : question.correctOptionIds.includes(option.id);
            return (
              <span
                key={option.id}
                className={`flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] px-2 py-1.5 text-[12.5px] font-extrabold ${
                  correct
                    ? "border-ok bg-ok-soft"
                    : "border-ink/10 bg-white text-ink/70"
                }`}
              >
                <span className="num grid size-5 shrink-0 place-items-center rounded-[6px] border border-ink/12 text-[10px]">
                  {LETTERS[i]}
                </span>
                <span className="truncate">{option.label || "—"}</span>
                {correct ? (
                  <Check size={13} strokeWidth={3} className="ml-auto text-ok" />
                ) : null}
              </span>
            );
          })}
        </div>
      ) : null}

      {question?.type === "true_false" ? (
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {[
            { value: true, label: copy.true, emoji: "✅" },
            { value: false, label: copy.false, emoji: "❌" },
          ].map((option) => {
            const correct = option.value === question.correct;
            return (
              <span
                key={option.label}
                className={`flex h-14 items-center justify-center gap-1.5 rounded-xl border-[1.5px] text-[13.5px] font-black ${
                  correct ? "border-ok bg-ok-soft" : "border-ink/10 text-ink/70"
                }`}
              >
                <span aria-hidden>{option.emoji}</span>
                {option.label}
              </span>
            );
          })}
        </div>
      ) : null}

      {question?.type === "fill_blank" ? (
        <>
          {question.wordBank?.length ? (
            <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
              {question.wordBank.map((word) => (
                <span
                  key={word}
                  className="rounded-lg border border-ink/10 bg-white px-2 py-1 text-[11px] font-bold"
                >
                  {word}
                </span>
              ))}
            </div>
          ) : null}
          <div className="mt-2.5 flex flex-col items-center gap-2 rounded-xl border border-ink/8 bg-sheet px-2 py-3">
            <span className="text-[10.5px] font-extrabold text-ink/50">
              {copy.answer}
            </span>
            <span className="num grid h-10 min-w-[72px] place-items-center rounded-xl border-[2px] border-dashed border-toan/60 bg-white px-3 text-[20px] font-bold">
              ?
            </span>
            {!question.wordBank?.length ? (
              <span className="text-[10.5px] font-bold text-ink/50">
                {question.keypad === "number"
                  ? copy.numberKeypad
                  : copy.letterKeypad}
              </span>
            ) : null}
          </div>
        </>
      ) : null}

      {question?.type === "matching" ? (
        <div className="mt-2.5 space-y-1.5 rounded-xl border border-ink/8 bg-sheet p-2.5">
          {question.pairs.map((pair) => (
            <div
              key={pair.left}
              className="flex items-center justify-between gap-2 text-[12.5px] font-bold"
            >
              <span className="truncate">{pair.left}</span>
              <span aria-hidden>→</span>
              <span className="truncate text-right">{pair.right}</span>
            </div>
          ))}
        </div>
      ) : null}

      {question ? (
        <div className="mt-3 rounded-xl bg-ok-soft px-2.5 py-2">
          <p className="text-[10.5px] font-extrabold tracking-wide text-[#0a6a5f] uppercase">
            {copy.correctAnswer}
          </p>
          <p className="mt-0.5 text-[13px] font-black">{correctLabel(question)}</p>
        </div>
      ) : null}

      {question?.hint ? (
        <p className="mt-2 text-[11.5px] font-semibold text-ink/55">
          <span className="font-extrabold text-ink/70">{copy.hint}:</span>{" "}
          {question.hint}
        </p>
      ) : null}

      {question?.explanation ? (
        <p className="mt-1.5 text-[11.5px] font-semibold text-ink/55">
          <span className="font-extrabold text-ink/70">{copy.explanation}:</span>{" "}
          {question.explanation}
        </p>
      ) : null}
    </div>
  );
}
