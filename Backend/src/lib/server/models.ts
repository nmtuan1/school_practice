import type {
  AppSettings,
  MultipleChoiceQuestion,
  MultipleSelectQuestion,
  Question,
  Quiz,
  QuizAttempt,
  MatchingPair,
  SpeechLang,
  SubjectId,
} from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/data/seed";
import { toUser } from "./auth";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Dữ liệu câu hỏi không hợp lệ: thiếu ${field}.`);
  }
  return value;
}

function questionOptions(value: unknown, id: string) {
  if (!Array.isArray(value)) {
    throw new Error(`Câu hỏi ${id} thiếu danh sách lựa chọn.`);
  }
  return value.map((option, index) => {
    if (typeof option === "string") {
      return { id: `${id}_o${index + 1}`, label: option };
    }
    if (!isRecord(option) || typeof option.label !== "string") {
      throw new Error(`Câu hỏi ${id} có lựa chọn không hợp lệ.`);
    }
    return {
      id: typeof option.id === "string" ? option.id : `${id}_o${index + 1}`,
      label: option.label,
    };
  });
}

export function questionFromDatabase(value: unknown): Question {
  if (!isRecord(value)) throw new Error("Dữ liệu câu hỏi không hợp lệ.");
  const id = requiredString(value.id, "id");
  const prompt = requiredString(value.prompt, "prompt");
  const explanation =
    typeof value.explanation === "string" ? value.explanation : "";
  const base: {
    id: string;
    prompt: string;
    explanation: string;
    stage?: string;
    imageUrl?: string;
    hint?: string;
    speechLang?: SpeechLang;
  } = {
    id,
    prompt,
    explanation,
    stage:
      typeof value.stage === "string"
        ? value.stage
        : typeof value.visual === "string"
          ? value.visual
          : undefined,
    imageUrl: typeof value.imageUrl === "string" ? value.imageUrl : undefined,
    hint: typeof value.hint === "string" ? value.hint : undefined,
    speechLang:
      value.speechLang === "en-US" || value.speechLang === "vi-VN"
        ? value.speechLang
        : undefined,
  };

  if (value.type === "multiple_choice") {
    const options = questionOptions(value.options, id);

    const legacyCorrectOption =
      typeof value.correctOptionId === "string"
        ? options.find((option) => option.id === value.correctOptionId)?.label
        : undefined;
    const correctAnswer =
      typeof value.correctAnswer === "string"
        ? value.correctAnswer
        : legacyCorrectOption;
    const correctOptionId =
      options.find((option) => option.label === correctAnswer)?.id ??
      legacyCorrectOption;
    if (!correctOptionId) {
      throw new Error(`Câu hỏi ${id} thiếu đáp án đúng hợp lệ.`);
    }
    return {
      ...base,
      type: "multiple_choice",
      options,
      correctOptionId,
    } satisfies MultipleChoiceQuestion;
  }

  if (value.type === "multiple_select") {
    const options = questionOptions(value.options, id);
    const rawCorrectOptionIds = value.correctOptionIds;
    const correctOptionIds = Array.isArray(rawCorrectOptionIds)
      ? rawCorrectOptionIds.filter(
          (optionId: unknown): optionId is string =>
            typeof optionId === "string",
        )
      : [];
    if (
      !Array.isArray(rawCorrectOptionIds) ||
      correctOptionIds.length !== rawCorrectOptionIds.length ||
      correctOptionIds.length === 0 ||
      !correctOptionIds.every((optionId) =>
        options.some((option) => option.id === optionId),
      ) ||
      new Set(correctOptionIds).size !== correctOptionIds.length
    ) {
      throw new Error(`Câu hỏi ${id} thiếu đáp án đúng hợp lệ.`);
    }
    return {
      ...base,
      type: "multiple_select",
      options,
      correctOptionIds,
    } satisfies MultipleSelectQuestion;
  }

  if (value.type === "true_false") {
    const correct =
      typeof value.correct === "boolean"
        ? value.correct
        : value.correctAnswer;
    if (typeof correct !== "boolean") {
      throw new Error(`Câu hỏi ${id} thiếu đáp án đúng/sai.`);
    }
    return { ...base, type: "true_false", correct };
  }

  if (value.type === "fill_blank") {
    const correctAnswer = requiredString(
      value.correctAnswer,
      `đáp án câu ${id}`,
    );
    if (
      value.wordBank !== undefined &&
      (!Array.isArray(value.wordBank) ||
        !value.wordBank.every(
          (word) => typeof word === "string" && word.trim().length > 0,
        ))
    ) {
      throw new Error(`Câu hỏi ${id} có ngân hàng từ không hợp lệ.`);
    }
    const wordBank =
      Array.isArray(value.wordBank) && value.wordBank.length > 0
        ? value.wordBank
        : undefined;
    const keypad =
      value.keypad === "number" || value.keypad === "letter"
        ? value.keypad
        : value.keypadType === "number" || value.keypadType === "letter"
          ? value.keypadType
          : /^\d+$/.test(correctAnswer.trim())
            ? "number"
            : "letter";
    return {
      ...base,
      type: "fill_blank",
      correctAnswer,
      keypad,
      wordBank,
    };
  }
  if (value.type === "matching") {
    if (!Array.isArray(value.pairs) || value.pairs.length === 0) {
      throw new Error(`Câu hỏi ${id} thiếu danh sách cặp ghép.`);
    }
    const pairs = value.pairs.map((item): MatchingPair => {
      if (
        !isRecord(item) ||
        typeof item.left !== "string" ||
        !item.left.trim() ||
        typeof item.right !== "string" ||
        !item.right.trim() ||
        (item.sentence !== undefined && typeof item.sentence !== "string")
      ) {
        throw new Error(`Câu hỏi ${id} có cặp ghép không hợp lệ.`);
      }
      return {
        left: item.left,
        right: item.right,
        sentence: typeof item.sentence === "string" ? item.sentence : undefined,
      };
    });
    if (
      new Set(pairs.map((pair) => pair.left)).size !== pairs.length ||
      new Set(pairs.map((pair) => pair.right)).size !== pairs.length
    ) {
      throw new Error(`Câu hỏi ${id} có giá trị ghép bị trùng.`);
    }
    return {
      ...base,
      type: "matching",
      pairs,
      subType: typeof value.subType === "string" ? value.subType : undefined,
    };
  }
  throw new Error(`Câu hỏi ${id} có dạng không được hỗ trợ.`);
}

export function questionToDatabase(question: Question): JsonRecord {
  const common = {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    visual: question.stage,
    imageUrl: question.imageUrl,
    hint: question.hint,
    explanation: question.explanation,
    speechLang: question.speechLang,
  };
  if (question.type === "multiple_choice") {
    return {
      ...common,
      options: question.options.map((option) => option.label),
      correctAnswer:
        question.options.find((option) => option.id === question.correctOptionId)
          ?.label ?? "",
    };
  }
  if (question.type === "multiple_select") {
    return {
      ...common,
      options: question.options,
      correctOptionIds: question.correctOptionIds,
    };
  }
  if (question.type === "true_false") {
    return { ...common, correctAnswer: question.correct };
  }
  if (question.type === "matching") {
    return {
      ...common,
      pairs: question.pairs,
      subType: question.subType,
    };
  }
  return {
    ...common,
    correctAnswer: question.correctAnswer,
    keypadType: question.keypad,
    wordBank: question.wordBank,
  };
}

export function toQuiz(row: JsonRecord): Quiz {
  if (!Array.isArray(row.questions)) {
    throw new Error(`Bộ đề ${String(row.id)} có danh sách câu hỏi không hợp lệ.`);
  }
  return {
    id: String(row.id),
    bankId:
      typeof row.bank_id === "string" ? row.bank_id : String(row.id),
    version:
      typeof row.version === "number" ? row.version : Number(row.version ?? 1),
    grade: Number(row.grade),
    subject: String(row.subject) as SubjectId,
    topic: String(row.topic),
    title: String(row.title),
    description: typeof row.description === "string" ? row.description : undefined,
    questions: row.questions.map(questionFromDatabase),
    questionCount: Number(row.question_count),
    sortOrder: Number(row.sort_order),
    isPublished: Boolean(row.is_published),
    createdBy: typeof row.created_by === "string" ? row.created_by : undefined,
    createdAt: String(row.created_at),
  };
}

export function toAttempt(row: JsonRecord): QuizAttempt {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    quizId: String(row.quiz_id),
    grade: Number(row.grade),
    subject: String(row.subject) as SubjectId,
    score: Number(row.score),
    totalQuestions: Number(row.total_questions),
    accuracyPct: Number(row.accuracy_pct),
    starsEarned: Number(row.stars_earned),
    durationSeconds: Number(row.duration_seconds ?? 0),
    wrongQuestionIds: Array.isArray(row.wrong_question_ids)
      ? row.wrong_question_ids.map(String)
      : [],
    answersSnapshot: isRecord(row.answers_snapshot)
      ? Object.fromEntries(
          Object.entries(row.answers_snapshot).map(([key, value]) => [
            key,
            String(value),
          ]),
        )
      : undefined,
    academicYearId:
      typeof row.academic_year_id === "string"
        ? row.academic_year_id
        : undefined,
    classSectionId:
      typeof row.class_section_id === "string"
        ? row.class_section_id
        : undefined,
    enrollmentId:
      typeof row.enrollment_id === "string" ? row.enrollment_id : undefined,
    completedAt: String(row.completed_at),
  };
}

export function settingsFromRows(rows: JsonRecord[]): AppSettings {
  const values = new Map(rows.map((row) => [String(row.key), row.value]));
  const enabledGrades = values.get("enabled_grades");
  const grade1Subjects = values.get("grade_1_subjects");
  const gradeSubjectsValue = values.get("grade_subjects");
  const rawQuizPlayer = values.get("quiz_player_config");
  const quizPlayer = isRecord(rawQuizPlayer) ? rawQuizPlayer : {};
  const settings = { ...DEFAULT_SETTINGS };
  const rawGrade1Subjects = isRecord(gradeSubjectsValue)
    ? gradeSubjectsValue["1"]
    : undefined;
  const gradeSubjects = Object.fromEntries(
    Array.from({ length: 12 }, (_, index) => {
      const grade = index + 1;
      const raw = isRecord(gradeSubjectsValue)
        ? gradeSubjectsValue[String(grade)]
        : undefined;
      return [
        grade,
        {
          ...settings.gradeSubjects[grade],
          ...(isRecord(raw) ? raw : {}),
        },
      ];
    }),
  ) as AppSettings["gradeSubjects"];
  if (isRecord(grade1Subjects) && !isRecord(rawGrade1Subjects)) {
    gradeSubjects[1] = {
      ...gradeSubjects[1],
      ...grade1Subjects,
    };
  }
  return {
    enabledGrades: Array.isArray(enabledGrades)
      ? enabledGrades.map(Number).filter((grade) => grade >= 1 && grade <= 12)
      : [...settings.enabledGrades],
    grade1Subjects: gradeSubjects[1],
    gradeSubjects,
    quizPlayer: {
      showTimer:
        typeof quizPlayer.show_timer === "boolean"
          ? quizPlayer.show_timer
          : typeof quizPlayer.showTimer === "boolean"
            ? quizPlayer.showTimer
            : settings.quizPlayer.showTimer,
      allowHint:
        typeof quizPlayer.allow_hint === "boolean"
          ? quizPlayer.allow_hint
          : typeof quizPlayer.allowHint === "boolean"
            ? quizPlayer.allowHint
            : settings.quizPlayer.allowHint,
      enableTts:
        typeof quizPlayer.enable_tts === "boolean"
          ? quizPlayer.enable_tts
          : typeof quizPlayer.enableTts === "boolean"
            ? quizPlayer.enableTts
            : settings.quizPlayer.enableTts,
      minPasswordLength:
        typeof quizPlayer.min_password_length === "number"
          ? quizPlayer.min_password_length
          : typeof quizPlayer.minPasswordLength === "number"
            ? quizPlayer.minPasswordLength
            : settings.quizPlayer.minPasswordLength,
    },
  };
}

export { toUser };
