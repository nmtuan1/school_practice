import * as pdfMake from "pdfmake/build/pdfmake";
import * as vfsFonts from "pdfmake/build/vfs_fonts";
import type {
  Content,
  TDocumentDefinitions,
  TFontDictionary,
} from "pdfmake/interfaces";
import type { Question, Quiz } from "@/lib/types";
import { SUBJECT_META } from "./subjects";

type FontVfs = Record<string, string> & {
  default?: Record<string, string>;
  vfs?: Record<string, string>;
};

const fontVfsModule = vfsFonts as unknown as FontVfs;
const fontVfs = fontVfsModule.vfs ?? fontVfsModule.default ?? fontVfsModule;

const fonts: TFontDictionary = {
  Roboto: {
    normal: "Roboto-Regular.ttf",
    bold: "Roboto-Medium.ttf",
    italics: "Roboto-Italic.ttf",
    bolditalics: "Roboto-MediumItalic.ttf",
  },
};

function questionContent(question: Question, index: number): Content {
  const content: Content[] = [
    { text: `${index + 1}. ${question.prompt}`, style: "question" },
  ];

  if (question.stage) {
    content.push({ text: question.stage, style: "visual" });
  }

  if (
    question.type === "multiple_choice" ||
    question.type === "multiple_select"
  ) {
    question.options.forEach((option, optionIndex) => {
      content.push({
        text: `${String.fromCharCode(65 + optionIndex)}.  ${option.label}`,
        margin: [16, 2, 0, 2],
      });
    });
  } else if (question.type === "true_false") {
    content.push({ text: "(   ) Đúng        (   ) Sai", margin: [16, 4, 0, 2] });
  } else if (question.type === "fill_blank") {
    content.push({
      text: "Đáp án: __________________________________________",
      margin: [16, 6, 0, 2],
    });
  } else {
    const rightItems = question.pairs
      .map((pair) => pair.right)
      .sort((left, right) => left.localeCompare(right));
    content.push({
      text: "Nối mỗi mục bên trái với đáp án phù hợp bên phải:",
      style: "instruction",
      margin: [0, 4, 0, 5],
    });
    content.push({
      columns: [
        {
          width: "*",
          stack: question.pairs.map((pair, pairIndex) => ({
            text: `${pairIndex + 1}.  ${pair.left}     __________`,
            margin: [0, 2, 0, 2],
          })),
        },
        {
          width: "*",
          stack: rightItems.map((item, itemIndex) => ({
            text: `${String.fromCharCode(65 + itemIndex)}.  ${item}`,
            margin: [0, 2, 0, 2],
          })),
        },
      ],
      columnGap: 18,
    });
  }

  return { stack: content, margin: [0, 0, 0, 16] };
}

function answerContent(question: Question, index: number): Content {
  let answer: string;
  if (question.type === "multiple_choice") {
    answer =
      question.options.find((option) => option.id === question.correctOptionId)
        ?.label ?? "—";
  } else if (question.type === "multiple_select") {
    const correctOptionIds = new Set(question.correctOptionIds);
    answer = question.options
      .filter((option) => correctOptionIds.has(option.id))
      .map((option) => option.label)
      .join(", ");
  } else if (question.type === "true_false") {
    answer = question.correct ? "Đúng" : "Sai";
  } else if (question.type === "fill_blank") {
    answer = question.correctAnswer;
  } else {
    answer = question.pairs
      .map(
        (pair) =>
          `${pair.left} → ${pair.right}${pair.sentence ? ` (${pair.sentence})` : ""}`,
      )
      .join("\n");
  }

  const content: Content[] = [
    { text: `${index + 1}. ${question.prompt}`, style: "question" },
    { text: answer, margin: [16, 2, 0, 2] },
  ];
  if (question.explanation) {
    content.push({
      text: `Giải thích: ${question.explanation}`,
      style: "explanation",
      margin: [16, 3, 0, 0],
    });
  }
  return { stack: content, margin: [0, 0, 0, 13] };
}

function safeFilename(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `de-${slug || "luyen-tap"}.pdf`;
}

export function downloadQuizPdf(quiz: Quiz, includeAnswerKey: boolean): void {
  if (quiz.questions.length === 0) {
    throw new Error("Bộ đề chưa có câu hỏi để xuất PDF.");
  }

  const content: Content[] = [
    { text: quiz.title, style: "title" },
    {
      text: `Môn: ${SUBJECT_META[quiz.subject].name}    Khối: ${quiz.grade}    Chủ đề: ${quiz.topic}`,
      style: "metadata",
    },
    {
      text: "Học sinh: ______________________________    Lớp: __________    Ngày: ____ / ____ / ______",
      style: "student",
    },
    { text: " ", margin: [0, 2, 0, 2] },
    ...quiz.questions.map(questionContent),
  ];

  if (includeAnswerKey) {
    content.push(
      { text: "ĐÁP ÁN - DÀNH CHO GIÁO VIÊN", style: "title", pageBreak: "before" },
      ...quiz.questions.map(answerContent),
    );
  }

  const definition: TDocumentDefinitions = {
    info: {
      title: quiz.title,
      subject: quiz.topic,
      creator: "Học Vui",
    },
    pageSize: "A4",
    pageMargins: [42, 42, 42, 48],
    defaultStyle: {
      font: "Roboto",
      fontSize: 11,
      lineHeight: 1.25,
    },
    styles: {
      title: {
        fontSize: 18,
        bold: true,
        alignment: "center",
        margin: [0, 0, 0, 8],
      },
      metadata: {
        alignment: "center",
        fontSize: 10,
        margin: [0, 0, 0, 12],
      },
      student: {
        fontSize: 10,
        margin: [0, 0, 0, 14],
      },
      question: {
        bold: true,
        fontSize: 12,
        margin: [0, 0, 0, 4],
      },
      visual: {
        alignment: "center",
        fontSize: 14,
        margin: [0, 4, 0, 5],
      },
      instruction: {
        italics: true,
        fontSize: 10,
      },
      explanation: {
        fontSize: 10,
        color: "#555555",
      },
    },
    footer: (currentPage, pageCount) => ({
      text: `${quiz.title}  ·  Trang ${currentPage}/${pageCount}`,
      alignment: "center",
      fontSize: 8,
      color: "#777777",
      margin: [0, 16, 0, 0],
    }),
    content,
  };

  pdfMake.createPdf(definition, undefined, fonts, fontVfs).download(
    safeFilename(quiz.title),
  );
}
