"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CircleAlert,
  Eye,
  Plus,
  Save,
  Sparkles,
  SquarePen,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { AdminShell } from "@/components/layout/admin-shell";
import { QuestionPreview } from "@/components/admin/question-preview";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import {
  Helper,
  SelectInput,
  TextAreaInput,
  TextInput,
} from "@/components/ui/field";
import { useToast } from "@/lib/toast";
import { useApp } from "@/lib/store";
import {
  isAllowedImageUrl,
  MAX_TOTAL_IMAGE_SIZE_BYTES,
  validateQuizImageFile,
} from "@/lib/quiz-image-validation";
import { ALL_GRADES, SUBJECT_LIST, SUBJECT_META } from "@/lib/subjects";
import type {
  KeypadType,
  Question,
  QuestionType,
  Quiz,
  SubjectId,
} from "@/lib/types";

const LETTERS = ["A", "B", "C", "D"];
const MAX_QUESTIONS = 50;
const QUESTION_TYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: "multiple_choice", label: "Trắc nghiệm" },
  { value: "multiple_select", label: "Trắc nghiệm nhiều lựa chọn" },
  { value: "true_false", label: "Đúng / Sai" },
  { value: "fill_blank", label: "Điền trống" },
  { value: "matching", label: "Nối câu" },
];
const INPUT_CLASS =
  "h-11 w-full rounded-xl border-[1.5px] border-ink/12 bg-sheet px-3 text-[14px] font-bold outline-none placeholder:font-semibold placeholder:text-ink/35 focus:border-ink focus:bg-white";

function isQuestionType(value: string): value is QuestionType {
  return QUESTION_TYPE_OPTIONS.some((option) => option.value === value);
}

let keySeed = 0;
function nextKey() {
  keySeed += 1;
  return `qb_${Date.now().toString(36)}_${keySeed.toString(36)}`;
}

interface BuilderQuestion {
  key: string;
  type: QuestionType;
  prompt: string;
  stage: string;
  imageUrl?: string;
  imageFile?: File;
  imagePreviewUrl?: string;
  imageStorageBytes?: number;
  hint: string;
  explanation: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  correctOptionIds?: string[];
  correctBool: boolean;
  fillAnswer: string;
  wordBank?: string;
  keypad: KeypadType;
  pairs?: { left: string; right: string; sentence?: string }[];
}

function emptyQuestion(): BuilderQuestion {
  const key = nextKey();
  const options = [0, 1, 2, 3].map((i) => ({ id: `${key}_o${i + 1}`, label: "" }));
  return {
    key,
    type: "multiple_choice",
    prompt: "",
    stage: "",
    imageUrl: "",
    hint: "",
    explanation: "",
    options,
    correctOptionId: options[0].id,
    correctOptionIds: [options[0].id],
    correctBool: true,
    fillAnswer: "",
    wordBank: "",
    keypad: "number",
    pairs: [
      { left: "", right: "" },
      { left: "", right: "" },
    ],
  };
}

function makeQuestions(count: number): BuilderQuestion[] {
  return Array.from({ length: count }, () => emptyQuestion());
}

const SAMPLE: Omit<BuilderQuestion, "key">[] = [
  {
    type: "multiple_choice",
    prompt: "3 + 4 = ?",
    stage: "🍎🍎🍎 + 🍎🍎🍎🍎 = ?",
    hint: "Bé đếm từ 3 rồi đếm thêm 4 bước nhé.",
    explanation: "3 + 4 = 7. Ba quả thêm bốn quả là bảy quả.",
    options: [
      { id: "s1", label: "6" },
      { id: "s2", label: "7" },
      { id: "s3", label: "8" },
      { id: "s4", label: "5" },
    ],
    correctOptionId: "s2",
    correctBool: true,
    fillAnswer: "",
    keypad: "number",
  },
  {
    type: "multiple_choice",
    prompt: "9 – 5 = ?",
    stage: "🎈🎈🎈🎈🎈🎈🎈🎈🎈 − 🎈🎈🎈🎈🎈 = ?",
    hint: "Bé đếm lùi 5 bước từ 9.",
    explanation: "Đếm lùi 5 bước từ 9: 8, 7, 6, 5, 4. Vậy 9 – 5 = 4.",
    options: [
      { id: "s5", label: "3" },
      { id: "s6", label: "4" },
      { id: "s7", label: "5" },
      { id: "s8", label: "6" },
    ],
    correctOptionId: "s6",
    correctBool: true,
    fillAnswer: "",
    keypad: "number",
  },
  {
    type: "true_false",
    prompt: "6 + 2 bằng 8.",
    stage: "🔢 6 + 2 = 8",
    hint: "Đếm thêm 2 bước từ 6.",
    explanation: "6 + 2 = 8 nên câu này đúng.",
    options: [],
    correctOptionId: "",
    correctBool: true,
    fillAnswer: "",
    keypad: "number",
  },
  {
    type: "fill_blank",
    prompt: "Điền số còn thiếu: 7 + 3 = ?",
    stage: "",
    hint: "Đếm thêm 3 bước từ 7.",
    explanation: "7 + 3 = 10.",
    options: [],
    correctOptionId: "",
    correctBool: true,
    fillAnswer: "10",
    keypad: "number",
  },
  {
    type: "fill_blank",
    prompt: "Điền số còn thiếu: 10 – 4 = ?",
    stage: "",
    hint: "Đếm lùi 4 bước từ 10.",
    explanation: "Đếm lùi 4 bước từ 10: 9, 8, 7, 6. Vậy 10 – 4 = 6.",
    options: [],
    correctOptionId: "",
    correctBool: true,
    fillAnswer: "6",
    keypad: "number",
  },
];

function toQuestion(q: BuilderQuestion): Question {
  const base = {
    id: q.key,
    prompt: q.prompt.trim(),
    stage: q.stage.trim() || undefined,
    imageUrl: q.imageUrl?.trim() || undefined,
    hint: q.hint.trim() || undefined,
    explanation: q.explanation.trim(),
  };

  if (q.type === "multiple_choice") {
    const options = q.options
      .filter((o) => o.label.trim())
      .map((o) => ({ id: o.id, label: o.label.trim() }));
    const correctOptionId = options.some((o) => o.id === q.correctOptionId)
      ? q.correctOptionId
      : (options[0]?.id ?? "");
    return { ...base, type: "multiple_choice", options, correctOptionId };
  }

  if (q.type === "multiple_select") {
    const options = q.options
      .filter((o) => o.label.trim())
      .map((o) => ({ id: o.id, label: o.label.trim() }));
    const optionIds = new Set(options.map((option) => option.id));
    const correctOptionIds = (q.correctOptionIds ?? []).filter((id) =>
      optionIds.has(id),
    );
    return { ...base, type: "multiple_select", options, correctOptionIds };
  }

  if (q.type === "true_false") {
    return { ...base, type: "true_false", correct: q.correctBool };
  }

  if (q.type === "matching") {
    return {
      ...base,
      type: "matching",
      pairs: (q.pairs ?? []).map((pair) => ({
        left: pair.left.trim(),
        right: pair.right.trim(),
        sentence: pair.sentence?.trim() || undefined,
      })),
    };
  }

  const wordBank = q.wordBank
    ?.split(",")
    .map((word) => word.trim())
    .filter(Boolean);
  return {
    ...base,
    type: "fill_blank",
    correctAnswer: q.fillAnswer.trim(),
    keypad: q.keypad,
    wordBank: wordBank?.length ? wordBank : undefined,
  };
}

function isReady(q: BuilderQuestion): boolean {
  if (q.prompt.trim().length < 5) return false;
  if (q.type === "multiple_choice") {
    const filled = q.options.filter((o) => o.label.trim());
    return filled.length >= 2 && filled.some((o) => o.id === q.correctOptionId);
  }
  if (q.type === "multiple_select") {
    const filledIds = new Set(
      q.options.filter((option) => option.label.trim()).map((option) => option.id),
    );
    return (
      filledIds.size >= 2 &&
      (q.correctOptionIds ?? []).some((id) => filledIds.has(id))
    );
  }
  if (q.type === "fill_blank") return q.fillAnswer.trim().length > 0;
  if (q.type === "matching") {
    const pairs = q.pairs ?? [];
    return (
      pairs.length >= 2 &&
      pairs.every((pair) => pair.left.trim() && pair.right.trim()) &&
      new Set(pairs.map((pair) => pair.left.trim())).size === pairs.length &&
      new Set(pairs.map((pair) => pair.right.trim())).size === pairs.length
    );
  }
  return true;
}

async function uploadQuizImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const response = await fetch("/api/admin/upload-image", {
    method: "POST",
    body: formData,
    credentials: "same-origin",
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    throw new Error("Máy chủ trả về dữ liệu tải ảnh không hợp lệ.");
  }
  const result = payload as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(
      typeof result.error === "string"
        ? result.error
        : "Không thể tải ảnh lên Storage.",
    );
  }
  if (typeof result.imageUrl !== "string") {
    throw new Error("Máy chủ chưa trả về đường dẫn ảnh.");
  }
  return result.imageUrl;
}

function BuilderContent() {
  const { addQuiz } = useApp();
  const { showToast } = useToast();

  const [grade, setGrade] = useState("1");
  const [subjectId, setSubjectId] = useState<SubjectId>("toan");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<BuilderQuestion[]>(() => makeQuestions(5));
  const [questionCountInput, setQuestionCountInput] = useState("5");
  const [questionCountError, setQuestionCountError] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [created, setCreated] = useState<Quiz | null>(null);
  const [imageUploadErrors, setImageUploadErrors] = useState<
    Record<string, string>
  >({});
  const [isPublishing, setIsPublishing] = useState(false);
  const [uploadingImageKey, setUploadingImageKey] = useState<string | null>(
    null,
  );
  const imagePreviewUrls = useRef(new Map<string, string>());

  useEffect(
    () => () => {
      imagePreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      imagePreviewUrls.current.clear();
    },
    [],
  );

  const subject = SUBJECT_META[subjectId];
  const selectedIndex = Math.max(
    0,
    questions.findIndex((q) => q.key === selectedKey),
  );
  const previewQuestion = questions[selectedIndex]
    ? toQuestion({
        ...questions[selectedIndex],
        imageUrl:
          questions[selectedIndex].imagePreviewUrl ??
          questions[selectedIndex].imageUrl,
      })
    : null;
  const readyCount = useMemo(() => questions.filter(isReady).length, [questions]);

  const releaseImagePreview = (key: string) => {
    const url = imagePreviewUrls.current.get(key);
    if (url) {
      URL.revokeObjectURL(url);
      imagePreviewUrls.current.delete(key);
    }
  };

  const releaseAllImagePreviews = () => {
    imagePreviewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    imagePreviewUrls.current.clear();
  };

  const chooseImageFile = (key: string, file: File) => {
    const validationError = validateQuizImageFile(file);
    if (validationError) {
      setImageUploadErrors((previous) => ({
        ...previous,
        [key]: validationError,
      }));
      return;
    }

    releaseImagePreview(key);
    const imagePreviewUrl = URL.createObjectURL(file);
    imagePreviewUrls.current.set(key, imagePreviewUrl);
    patch(key, { imageFile: file, imagePreviewUrl });
    setImageUploadErrors((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const patch = (key: string, next: Partial<BuilderQuestion>) => {
    setQuestions((prev) =>
      prev.map((q) => (q.key === key ? { ...q, ...next } : q)),
    );
  };

  const changeQuestionType = (key: string, type: QuestionType) => {
    setQuestions((previous) =>
      previous.map((question) => {
        if (question.key !== key) return question;
        if (type === "multiple_select" && question.type === "multiple_choice") {
          return {
            ...question,
            type,
            correctOptionIds: [question.correctOptionId],
          };
        }
        if (type === "multiple_choice" && question.type === "multiple_select") {
          return {
            ...question,
            type,
            correctOptionId:
              question.correctOptionIds?.[0] ?? question.options[0]?.id ?? "",
          };
        }
        return { ...question, type };
      }),
    );
  };

  const resize = (count: number) => {
    if (count < questions.length) {
      questions.slice(count).forEach((question) => {
        releaseImagePreview(question.key);
      });
    }
    setQuestions((prev) => {
      if (count === prev.length) return prev;
      if (count < prev.length) return prev.slice(0, count);
      return [...prev, ...Array.from({ length: count - prev.length }, emptyQuestion)];
    });
    setQuestionCountInput(String(count));
    setQuestionCountError("");
  };

  const commitQuestionCount = () => {
    const count = Number(questionCountInput);
    if (
      !/^\d+$/.test(questionCountInput) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > MAX_QUESTIONS
    ) {
      setQuestionCountError(`Nhập số nguyên từ 1 đến ${MAX_QUESTIONS}.`);
      return;
    }

    resize(count);
  };

  const removeQuestion = (key: string) => {
    if (questions.length <= 1) return;
    releaseImagePreview(key);
    setQuestions((prev) => (prev.length <= 1 ? prev : prev.filter((q) => q.key !== key)));
    setQuestionCountInput(String(Math.max(1, questions.length - 1)));
    setQuestionCountError("");
  };

  const patchOption = (key: string, optionId: string, label: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.key === key
          ? {
              ...q,
              options: q.options.map((o) =>
                o.id === optionId ? { ...o, label } : o,
              ),
            }
          : q,
      ),
    );
  };

  const addOption = (key: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.key === key && q.options.length < 4
          ? {
              ...q,
              options: [
                ...q.options,
                { id: `${q.key}_o${q.options.length + 1}_${nextKey()}`, label: "" },
              ],
            }
          : q,
      ),
    );
  };

  const removeOption = (key: string, optionId: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.key !== key || q.options.length <= 2) return q;
        const options = q.options.filter((o) => o.id !== optionId);
        const remainingCorrectOptionIds = (q.correctOptionIds ?? []).filter(
          (id) => id !== optionId,
        );
        return {
          ...q,
          options,
          correctOptionId:
            q.correctOptionId === optionId
              ? (options[0]?.id ?? "")
              : q.correctOptionId,
          correctOptionIds:
            remainingCorrectOptionIds.length > 0
              ? remainingCorrectOptionIds
              : options[0]
                ? [options[0].id]
                : [],
        };
      }),
    );
  };

  const fillSample = () => {
    releaseAllImagePreviews();
    setTitle("Đề số 8 - Ôn tập phép cộng trừ");
    setTopic("Phép cộng, phép trừ");
    setDescription("Ôn lại phép cộng và phép trừ trong phạm vi 10.");
    setGrade("1");
    setSubjectId("toan");
    setQuestions(
      SAMPLE.map((item) => ({ ...item, key: nextKey() })),
    );
    setQuestionCountInput(String(SAMPLE.length));
    setQuestionCountError("");
    setSelectedKey(null);
    setErrors([]);
    setImageUploadErrors({});
    setCreated(null);
    showToast("Đã điền đề mẫu Lớp 1. Bé có thể sửa lại rồi xuất bản.", "info");
  };

  const validate = (): string[] => {
    const list: string[] = [];
    if (title.trim().length < 5) list.push("Tên đề cần ít nhất 5 ký tự.");
    if (!topic.trim()) list.push("Cần nhập tên chuyên đề.");
    if (questions.length === 0) list.push("Đề cần ít nhất 1 câu hỏi.");
    if (
      questionCountError ||
      !/^\d+$/.test(questionCountInput) ||
      Number(questionCountInput) !== questions.length
    ) {
      list.push("Hãy nhập và áp dụng số câu hỏi hợp lệ trước khi xuất bản.");
    }

    const totalImageSize = questions.reduce(
      (total, question) =>
        total +
        (question.imageFile?.size ?? question.imageStorageBytes ?? 0),
      0,
    );
    if (totalImageSize > MAX_TOTAL_IMAGE_SIZE_BYTES) {
      list.push("Tổng dung lượng ảnh của một đề không được vượt quá 20 MB.");
    }

    questions.forEach((q, i) => {
      const imagePath = q.imageUrl?.trim();
      if (
        !q.imageFile &&
        imagePath &&
        !isAllowedImageUrl(imagePath)
      ) {
        list.push(
          `Câu ${i + 1}: dùng đường dẫn /images/ hoặc URL ảnh HTTPS công khai.`,
        );
      }
      if (q.prompt.trim().length < 5) {
        list.push(`Câu ${i + 1}: cần nhập câu hỏi (ít nhất 5 ký tự).`);
        return;
      }
      if (q.type === "multiple_choice") {
        const filled = q.options.filter((o) => o.label.trim());
        if (filled.length < 2) {
          list.push(`Câu ${i + 1}: cần ít nhất 2 lựa chọn có nội dung.`);
        } else if (!filled.some((o) => o.id === q.correctOptionId)) {
          list.push(`Câu ${i + 1}: đáp án đúng đang để trống.`);
        }
      }
      if (q.type === "multiple_select") {
        const filled = q.options.filter((o) => o.label.trim());
        const correctOptionIds = q.correctOptionIds ?? [];
        if (filled.length < 2) {
          list.push(`Câu ${i + 1}: cần ít nhất 2 lựa chọn có nội dung.`);
        } else if (
          correctOptionIds.length === 0 ||
          !correctOptionIds.some((id) => filled.some((o) => o.id === id))
        ) {
          list.push(`Câu ${i + 1}: cần chọn ít nhất một đáp án đúng.`);
        }
      }
      if (q.type === "fill_blank" && !q.fillAnswer.trim()) {
        list.push(`Câu ${i + 1}: cần nhập đáp án đúng.`);
      }
      if (q.type === "fill_blank" && q.wordBank?.trim()) {
        const words = q.wordBank
          .split(",")
          .map((word) => word.trim().toLowerCase())
          .filter(Boolean);
        if (words.length < 2) {
          list.push(`Câu ${i + 1}: ngân hàng từ cần ít nhất 2 lựa chọn.`);
        } else if (new Set(words).size !== words.length) {
          list.push(`Câu ${i + 1}: ngân hàng từ không được có lựa chọn trùng nhau.`);
        } else if (!words.includes(q.fillAnswer.trim().toLowerCase())) {
          list.push(`Câu ${i + 1}: đáp án đúng cần có trong ngân hàng từ.`);
        }
      }
      if (q.type === "matching") {
        const pairs = q.pairs ?? [];
        if (pairs.length < 2) {
          list.push(`Câu ${i + 1}: cần ít nhất 2 cặp nối.`);
        } else if (
          pairs.some((pair) => !pair.left.trim() || !pair.right.trim())
        ) {
          list.push(`Câu ${i + 1}: cần nhập đầy đủ vế trái và vế phải.`);
        } else if (
          new Set(pairs.map((pair) => pair.left.trim())).size !== pairs.length ||
          new Set(pairs.map((pair) => pair.right.trim())).size !== pairs.length
        ) {
          list.push(`Câu ${i + 1}: các vế không được trùng nhau.`);
        }
      }
    });

    return list;
  };

  const publish = async () => {
    const found = validate();
    setErrors(found);
    if (found.length > 0) {
      showToast(`Còn ${found.length} lỗi cần sửa trước khi xuất bản.`, "error");
      return;
    }

    setIsPublishing(true);
    try {
      const questionsToPublish: Question[] = [];
      for (const question of questions) {
        let payload = toQuestion(question);
        if (question.imageFile) {
          setUploadingImageKey(question.key);
          const imageUrl = await uploadQuizImage(question.imageFile);
          payload = { ...payload, imageUrl };
          patch(question.key, {
            imageUrl,
            imageStorageBytes: question.imageFile.size,
            imageFile: undefined,
            imagePreviewUrl: undefined,
          });
          releaseImagePreview(question.key);
        }
        questionsToPublish.push(payload);
      }

      setUploadingImageKey(null);
      const quiz = await addQuiz({
        grade: Number(grade),
        subject: subjectId,
        topic: topic.trim(),
        title: title.trim(),
        description: description.trim() || undefined,
        questions: questionsToPublish,
      });

      setCreated(quiz);
      setErrors([]);
      showToast(
        `Đã tạo thành công "${quiz.title}" với ${quiz.questionCount} câu hỏi!`,
        "success",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể xuất bản bộ đề.";
      setErrors([message]);
      showToast(message, "error");
    } finally {
      setIsPublishing(false);
      setUploadingImageKey(null);
    }
  };

  const startOver = () => {
    releaseAllImagePreviews();
    setTitle("");
    setTopic("");
    setDescription("");
    setGrade("1");
    setSubjectId("toan");
    setQuestions(makeQuestions(5));
    setQuestionCountInput("5");
    setQuestionCountError("");
    setSelectedKey(null);
    setErrors([]);
    setCreated(null);
    setImageUploadErrors({});
  };

  return (
    <AdminShell>
      <div inert={isPublishing}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-black md:text-[30px]">Tạo đề luyện tập</h1>
          <p className="mt-1 text-[14px] font-semibold text-ink/60">
            Soạn đề theo từng câu, xem trước như học sinh rồi xuất bản.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={fillSample}>
          <Sparkles size={16} strokeWidth={2.5} />
          Điền đề mẫu Lớp 1
        </Button>
      </div>

      {created ? (
        <Slab className="mt-4 border-ok/35 bg-ok-soft px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ok text-white shadow-[0_2px_0_#0b7f72]">
              <Check size={22} strokeWidth={3} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[16px] leading-snug font-black">
                Đã tạo thành công “{created.title}” với {created.questionCount} câu
                hỏi!
              </p>
              <p className="num mt-1 text-[12px] font-semibold break-all text-ink/55">
                {SUBJECT_META[created.subject].name} · Lớp {created.grade} ·{" "}
                {created.id}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Link href={`/subjects/${created.subject}`} className="sm:w-auto">
              <Button size="sm" fullWidth>
                Xem trong danh sách môn
              </Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={startOver}>
              <Plus size={16} strokeWidth={3} />
              Tạo đề khác
            </Button>
          </div>
        </Slab>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Slab className="px-5 py-5">
            <h2 className="text-[18px] font-black">Thông tin đề</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectInput
                label="Khối lớp"
                value={grade}
                onChange={setGrade}
                options={ALL_GRADES.map((g) => ({ value: g, label: `Lớp ${g}` }))}
              />
              <SelectInput
                label="Môn học"
                value={subjectId}
                onChange={(v) => setSubjectId(v as SubjectId)}
                options={SUBJECT_LIST.map((s) => ({
                  value: s.id,
                  label: `${s.emoji} ${s.name}`,
                }))}
              />
              <div className="sm:col-span-2">
                <TextInput
                  label="Tên đề"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Đề số 8 - Ôn tập phép cộng trừ"
                  className="text-[16px]"
                />
              </div>
              <TextInput
                label="Chuyên đề"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ví dụ: Phép cộng, phép trừ"
                className="text-[15px]"
              />
              <div>
                <TextInput
                  label="Số câu hỏi"
                  type="number"
                  min={1}
                  max={MAX_QUESTIONS}
                  step={1}
                  value={questionCountInput}
                  onChange={(event) => {
                    setQuestionCountInput(event.target.value);
                    setQuestionCountError("");
                  }}
                  onBlur={commitQuestionCount}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                  helper={`Nhập số câu tùy chọn, từ 1 đến ${MAX_QUESTIONS}.`}
                  error={questionCountError || undefined}
                  className="h-11 text-[15px]"
                />
                <span className="num mt-1 inline-block rounded-lg bg-ink/5 px-2 py-1.5 text-[12px] font-bold text-ink/60">
                  Đã tạo {questions.length} câu
                </span>
              </div>
              <div className="sm:col-span-2">
                <TextAreaInput
                  label="Mô tả (không bắt buộc)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Một câu mô tả ngắn cho phụ huynh"
                />
              </div>
            </div>
          </Slab>

          {questions.map((q, i) => {
            const questionErrors = errors.filter((message) =>
              message.startsWith(`Câu ${i + 1}:`),
            );
            return (
              <Slab key={q.key} className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-2 border-b border-ink/8 px-4 py-3">
                  <span className="num grid size-8 place-items-center rounded-lg bg-ink/5 text-[13px] font-black">
                    {i + 1}
                  </span>
                  <span className="text-[13.5px] font-extrabold">Câu {i + 1}</span>

                  <div className="min-w-[200px] flex-1 sm:max-w-[360px]">
                    <SelectInput
                      label="Loại câu hỏi"
                      inline
                      value={q.type}
                      onChange={(value) => {
                        if (isQuestionType(value)) {
                          changeQuestionType(q.key, value);
                        }
                      }}
                      options={QUESTION_TYPE_OPTIONS}
                    />
                  </div>

                  <span className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedKey(q.key)}
                      aria-label={`Xem trước câu ${i + 1}`}
                      className={`grid size-9 place-items-center rounded-lg transition-colors ${
                        questions[selectedIndex]?.key === q.key
                          ? "bg-ink/8 text-ink"
                          : "text-ink/45 hover:bg-ink/5 hover:text-ink"
                      }`}
                    >
                      <Eye size={16} strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQuestion(q.key)}
                      disabled={questions.length <= 1}
                      aria-label={`Xoá câu ${i + 1}`}
                      className="grid size-9 place-items-center rounded-lg text-ink/45 transition-colors hover:bg-[#fdeeef] hover:text-err disabled:opacity-30"
                    >
                      <Trash2 size={16} strokeWidth={2.25} />
                    </button>
                  </span>
                </div>

                <div className="flex flex-col gap-3 px-4 py-4">
                  <TextAreaInput
                    label="Câu hỏi"
                    value={q.prompt}
                    onChange={(e) => patch(q.key, { prompt: e.target.value })}
                    rows={2}
                    placeholder="Ví dụ: Có 3 quả táo, mẹ cho thêm 4 quả nữa. Bé đếm xem có tất cả bao nhiêu quả?"
                  />
                  <TextInput
                    label="Hình ảnh / emoji (không bắt buộc)"
                    value={q.stage}
                    onChange={(e) => patch(q.key, { stage: e.target.value })}
                    placeholder="🍎🍎🍎 + 🍎🍎🍎🍎 = ?"
                    helper="Nhập emoji hoặc ký tự trực tiếp (Windows: nhấn Win + . để mở bảng emoji). Trường này chưa hỗ trợ tải ảnh lên."
                    className="text-[15px]"
                  />
                  <TextInput
                    label="Ảnh minh hoạ (không bắt buộc)"
                    value={q.imageUrl ?? ""}
                    onChange={(e) => {
                      releaseImagePreview(q.key);
                      patch(q.key, {
                        imageUrl: e.target.value,
                        imageStorageBytes: undefined,
                        imageFile: undefined,
                        imagePreviewUrl: undefined,
                      });
                      setImageUploadErrors((previous) => {
                        const next = { ...previous };
                        delete next[q.key];
                        return next;
                      });
                    }}
                    placeholder="https://example.com/image.png"
                    className="text-[15px]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor={`question-image-${q.key}`}
                      className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-ink/15 bg-white px-3 text-[13px] font-extrabold text-ink transition-colors hover:border-ink/35 ${
                        isPublishing ? "pointer-events-none opacity-50" : ""
                      }`}
                    >
                      <Upload size={15} strokeWidth={2.5} aria-hidden />
                      {q.imageFile ? "Đổi ảnh" : "Chọn ảnh"}
                    </label>
                    <input
                      id={`question-image-${q.key}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={isPublishing}
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        if (file) chooseImageFile(q.key, file);
                        event.currentTarget.value = "";
                      }}
                    />
                    {q.imageFile ? (
                      <span className="text-[12px] font-semibold text-ink/60">
                        {q.imageFile.name} ·{" "}
                        {Math.max(1, Math.ceil(q.imageFile.size / 1024))} KB
                      </span>
                    ) : null}
                    {uploadingImageKey === q.key ? (
                      <span role="status" className="text-[12px] font-bold text-ink/60">
                        Đang tải ảnh lên…
                      </span>
                    ) : null}
                  </div>
                  {imageUploadErrors[q.key] ? (
                    <p role="alert" className="text-[12px] font-bold text-err">
                      {imageUploadErrors[q.key]}
                    </p>
                  ) : null}
                  <Helper>
                    Dùng ảnh trong web/public hoặc URL ảnh HTTPS công khai. Tệp JPEG,
                    PNG, WebP tối đa 2 MB; tổng ảnh mỗi đề tối đa 20 MB. Ảnh
                    được tải lên khi xuất bản đề.
                  </Helper>

                  {q.type === "multiple_choice" ||
                  q.type === "multiple_select" ? (
                    <div>
                      <p className="mb-2 text-[14px] font-extrabold">
                        {q.type === "multiple_select"
                          ? "Lựa chọn và các đáp án đúng"
                          : "Lựa chọn và đáp án đúng"}
                      </p>
                      <div className="flex flex-col gap-2">
                        {q.options.map((option, oi) => {
                          const correct =
                            q.type === "multiple_choice"
                              ? q.correctOptionId === option.id
                              : (q.correctOptionIds ?? []).includes(option.id);
                          return (
                            <div key={option.id} className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (q.type === "multiple_choice") {
                                    patch(q.key, { correctOptionId: option.id });
                                    return;
                                  }
                                  const currentIds = q.correctOptionIds ?? [];
                                  patch(q.key, {
                                    correctOptionIds: correct
                                      ? currentIds.filter((id) => id !== option.id)
                                      : [...currentIds, option.id],
                                  });
                                }}
                                aria-pressed={correct}
                                aria-label={`Chọn ${LETTERS[oi]} là đáp án đúng`}
                                className={`grid size-9 shrink-0 place-items-center rounded-full border-[1.8px] text-[12px] font-black transition-colors ${
                                  correct
                                    ? "border-ink bg-ink text-[#FDFFFC]"
                                    : "border-ink/15 text-ink/55 hover:border-ink/35"
                                }`}
                              >
                                {correct ? (
                                  <Check size={15} strokeWidth={3} />
                                ) : (
                                  LETTERS[oi]
                                )}
                              </button>
                              <input
                                value={option.label}
                                onChange={(e) =>
                                  patchOption(q.key, option.id, e.target.value)
                                }
                                placeholder={`Lựa chọn ${LETTERS[oi]}`}
                                aria-label={`Lựa chọn ${LETTERS[oi]}`}
                                className={INPUT_CLASS}
                              />
                              {q.options.length > 2 ? (
                                <button
                                  type="button"
                                  onClick={() => removeOption(q.key, option.id)}
                                  aria-label={`Xoá lựa chọn ${LETTERS[oi]}`}
                                  className="grid size-9 shrink-0 place-items-center rounded-lg text-ink/35 transition-colors hover:bg-[#fdeeef] hover:text-err"
                                >
                                  <X size={15} strokeWidth={2.5} />
                                </button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                      {q.options.length < 4 ? (
                        <button
                          type="button"
                          onClick={() => addOption(q.key)}
                          className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-extrabold text-ink/60 transition-colors hover:bg-ink/5 hover:text-ink"
                        >
                          <Plus size={15} strokeWidth={3} />
                          Thêm lựa chọn
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {q.type === "true_false" ? (
                    <div>
                      <p className="mb-2 text-[14px] font-extrabold">Đáp án đúng</p>
                      <div className="flex gap-2">
                        {[
                          { value: true, label: "Đúng", emoji: "✅" },
                          { value: false, label: "Sai", emoji: "❌" },
                        ].map((option) => (
                          <button
                            key={option.label}
                            type="button"
                            onClick={() => patch(q.key, { correctBool: option.value })}
                            aria-pressed={q.correctBool === option.value}
                            className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-[1.5px] text-[14px] font-extrabold transition-colors ${
                              q.correctBool === option.value
                                ? "border-ink bg-ink text-[#FDFFFC]"
                                : "border-ink/12 bg-white text-ink/70 hover:border-ink/28"
                            }`}
                          >
                            <span aria-hidden>{option.emoji}</span>
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {q.type === "fill_blank" ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <TextInput
                        label="Đáp án đúng"
                        value={q.fillAnswer}
                        onChange={(e) => patch(q.key, { fillAnswer: e.target.value })}
                        placeholder="Ví dụ: 8"
                        className="num text-[16px]"
                      />
                      <TextInput
                        label="Ngân hàng từ (không bắt buộc)"
                        value={q.wordBank ?? ""}
                        onChange={(e) => patch(q.key, { wordBank: e.target.value })}
                        placeholder="cousin's, sister's, aunt's, dad's"
                        helper="Nhập các lựa chọn, ngăn cách bằng dấu phẩy. Đáp án đúng phải có trong danh sách."
                      />
                      <div>
                        <p className="mb-2 text-[14px] font-extrabold">
                          Bàn phím cho bé
                        </p>
                        <div className="flex gap-2">
                          {[
                            { value: "number" as const, label: "Số" },
                            { value: "letter" as const, label: "Chữ" },
                          ].map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => patch(q.key, { keypad: option.value })}
                              aria-pressed={q.keypad === option.value}
                              className={`h-11 flex-1 rounded-xl border-[1.5px] text-[14px] font-extrabold transition-colors ${
                                q.keypad === option.value
                                  ? "border-ink bg-ink text-[#FDFFFC]"
                                  : "border-ink/12 bg-white text-ink/70 hover:border-ink/28"
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {q.type === "matching" ? (
                    <div>
                      <p className="mb-2 text-[14px] font-extrabold">
                        Các cặp nối
                      </p>
                      <div className="space-y-2">
                        {(q.pairs ?? []).map((pair, pairIndex) => (
                          <div
                            key={`${q.key}_pair_${pairIndex}`}
                            className="grid grid-cols-1 gap-2 rounded-xl border border-ink/8 bg-sheet p-2.5 sm:grid-cols-[1fr_1fr_auto]"
                          >
                            <TextInput
                              label="Vế trái"
                              value={pair.left}
                              onChange={(e) =>
                                patch(q.key, {
                                  pairs: (q.pairs ?? []).map((item, index) =>
                                    index === pairIndex
                                      ? { ...item, left: e.target.value }
                                      : item,
                                  ),
                                })
                              }
                              placeholder="Ví dụ: Cà nhà về quê"
                              className="text-[14px]"
                            />
                            <TextInput
                              label="Vế phải"
                              value={pair.right}
                              onChange={(e) =>
                                patch(q.key, {
                                  pairs: (q.pairs ?? []).map((item, index) =>
                                    index === pairIndex
                                      ? { ...item, right: e.target.value }
                                      : item,
                                  ),
                                })
                              }
                              placeholder="Ví dụ: thăm ông bà"
                              className="text-[14px]"
                            />
                            {(q.pairs?.length ?? 0) > 2 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  patch(q.key, {
                                    pairs: (q.pairs ?? []).filter(
                                      (_, index) => index !== pairIndex,
                                    ),
                                  })
                                }
                                aria-label={`Xoá cặp nối ${pairIndex + 1}`}
                                className="mt-6 grid size-9 place-items-center rounded-lg text-ink/35 transition-colors hover:bg-[#fdeeef] hover:text-err"
                              >
                                <X size={15} strokeWidth={2.5} />
                              </button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          patch(q.key, {
                            pairs: [
                              ...(q.pairs ?? []),
                              { left: "", right: "" },
                            ],
                          })
                        }
                        className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-extrabold text-ink/60 transition-colors hover:bg-ink/5 hover:text-ink"
                      >
                        <Plus size={15} strokeWidth={3} />
                        Thêm cặp nối
                      </button>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextInput
                      label="Gợi ý (không bắt buộc)"
                      value={q.hint}
                      onChange={(e) => patch(q.key, { hint: e.target.value })}
                      placeholder="Bé đếm thêm 3 bước từ 5 nhé."
                      className="text-[14px]"
                    />
                    <TextAreaInput
                      label="Giải thích (không bắt buộc)"
                      value={q.explanation}
                      onChange={(e) => patch(q.key, { explanation: e.target.value })}
                      rows={2}
                      placeholder="Giải thích ngắn cho bé sau khi trả lời"
                      className="text-[14px]"
                    />
                  </div>

                  {questionErrors.length > 0 ? (
                    <div className="rounded-xl border border-err/30 bg-[#fdeeef] px-3 py-2">
                      {questionErrors.map((message) => (
                        <p
                          key={message}
                          className="flex items-center gap-1.5 text-[12.5px] font-bold text-err"
                        >
                          <CircleAlert size={13} strokeWidth={2.5} aria-hidden />
                          {message.replace(`Câu ${i + 1}: `, "")}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </div>
              </Slab>
            );
          })}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
            >
              <Plus size={16} strokeWidth={3} />
              Thêm câu hỏi
            </Button>
            <span className="num text-[12.5px] font-semibold text-ink/45">
              {questions.length} câu trong đề
            </span>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Eye size={16} strokeWidth={2.5} className="text-ink/50" aria-hidden />
              <p className="text-[13px] font-extrabold text-ink/60">
                Học sinh nhìn thấy như thế này
              </p>
            </div>
            <QuestionPreview
              question={previewQuestion}
              index={selectedIndex}
              total={questions.length}
              subject={subject}
              grade={Number(grade)}
            />
          </div>

          <Slab className="px-5 py-5">
            <h2 className="text-[18px] font-black">Xuất bản đề</h2>

            <dl className="mt-3 divide-y divide-ink/8 border-t border-ink/8">
              {[
                { k: "Khối lớp", v: `Lớp ${grade}` },
                { k: "Môn học", v: subject.name },
                { k: "Số câu hỏi", v: `${questions.length} câu` },
                { k: "Câu đã đủ đáp án", v: `${readyCount}/${questions.length}` },
              ].map((row) => (
                <div
                  key={row.k}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <dt className="text-[12.5px] font-extrabold text-ink/55">{row.k}</dt>
                  <dd className="num text-[13px] font-bold">{row.v}</dd>
                </div>
              ))}
            </dl>

            {Number(grade) !== 1 ? (
              <div className="mt-3 rounded-xl border border-star/35 bg-warn-soft px-3 py-2">
                <Helper>
                  Đề Lớp {grade} sẽ hiện khi khối này được mở trong cài đặt.
                </Helper>
              </div>
            ) : null}

            {errors.length > 0 ? (
              <div className="mt-3 rounded-xl border border-err/30 bg-[#fdeeef] px-3 py-2.5">
                <p className="flex items-center gap-1.5 text-[12.5px] font-black text-err">
                  <CircleAlert size={14} strokeWidth={2.75} aria-hidden />
                  {errors.length} lỗi cần sửa
                </p>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                  {errors.slice(0, 4).map((message) => (
                    <li key={message} className="text-[12px] font-semibold text-err">
                      {message}
                    </li>
                  ))}
                  {errors.length > 4 ? (
                    <li className="text-[12px] font-semibold text-err">
                      … và {errors.length - 4} lỗi khác
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}

            <Button
              fullWidth
              size="md"
              className="mt-4"
              onClick={publish}
              disabled={isPublishing}
            >
              <Save size={17} strokeWidth={2.5} />
              {isPublishing ? "Đang tải ảnh & xuất bản..." : "Lưu & Xuất Bản Đề"}
            </Button>
            <Helper>
              Đề xuất bản sẽ hiện ngay trong danh sách bài của môn {subject.name}.
            </Helper>
          </Slab>

          <Link
            href="/admin/settings"
            className="inline-flex items-center justify-center gap-2 text-[12.5px] font-extrabold text-ink/55 hover:text-ink"
          >
            <SquarePen size={14} strokeWidth={2.25} />
            Mở cài đặt khối lớp và môn học
          </Link>
        </aside>
      </div>
      </div>
      {isPublishing ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 grid place-items-center bg-ink/15 px-4 backdrop-blur-[1px]"
        >
          <div className="rounded-2xl border border-ink/10 bg-white px-6 py-4 text-center shadow-lift">
            <p className="text-[15px] font-black">
              {uploadingImageKey
                ? "Đang tải ảnh lên Storage..."
                : "Đang lưu và xuất bản đề..."}
            </p>
            <p className="mt-1 text-[12px] font-semibold text-ink/55">
              Vui lòng không đóng trang.
            </p>
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}

export default function QuizBuilderPage() {
  return (
    <RequireUser role="admin" allowStaff>
      <BuilderContent />
    </RequireUser>
  );
}
