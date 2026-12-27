"use client";

import { useMemo, useState } from "react";
import { Check, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { AdminShell } from "@/components/layout/admin-shell";
import { RequireUser } from "@/components/layout/require-user";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { Helper, SelectInput, TextAreaInput, TextInput } from "@/components/ui/field";
import { useToast } from "@/lib/toast";
import { useApp } from "@/lib/store";
import { isAllowedImageUrl } from "@/lib/quiz-image-validation";
import { SUBJECT_LIST, SUBJECT_META } from "@/lib/subjects";
import type { Question, QuestionType, Quiz } from "@/lib/types";

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: "Trắc nghiệm",
  multiple_select: "Trắc nghiệm nhiều lựa chọn",
  true_false: "Đúng / Sai",
  fill_blank: "Điền trống",
  matching: "Nối cặp",
};

function cloneQuestion(question: Question): Question {
  if (
    question.type === "multiple_choice" ||
    question.type === "multiple_select"
  ) {
    return {
      ...question,
      options: question.options.map((option) => ({ ...option })),
      ...(question.type === "multiple_select"
        ? { correctOptionIds: question.correctOptionIds.slice() }
        : {}),
    };
  }
  if (question.type === "fill_blank") {
    return { ...question, wordBank: question.wordBank?.slice() };
  }
  if (question.type === "matching") {
    return { ...question, pairs: question.pairs.map((pair) => ({ ...pair })) };
  }
  return { ...question };
}

function cloneQuiz(quiz: Quiz): Quiz {
  return { ...quiz, questions: quiz.questions.map(cloneQuestion) };
}

function createQuestion(quizId: string, type: QuestionType): Question {
  const id = `${quizId}_q_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  const common = { id, prompt: "", explanation: "" };

  if (type === "true_false") {
    return { ...common, type, correct: true };
  }
  if (type === "fill_blank") {
    return { ...common, type, correctAnswer: "", keypad: "number" };
  }
  if (type === "matching") {
    return { ...common, type, pairs: [{ left: "", right: "" }] };
  }
  const options = [
    { id: `${id}_a`, label: "" },
    { id: `${id}_b`, label: "" },
  ];
  if (type === "multiple_select") {
    return {
      ...common,
      type,
      options,
      correctOptionIds: [options[0].id],
    };
  }
  return { ...common, type, options, correctOptionId: options[0].id };
}

function normalizeQuestion(question: Question): Question {
  const common = {
    id: question.id,
    prompt: question.prompt.trim(),
    stage: question.stage?.trim() || undefined,
    imageUrl: question.imageUrl?.trim() || undefined,
    hint: question.hint?.trim() || undefined,
    explanation: question.explanation.trim(),
    speechLang: question.speechLang,
  };
  if (question.type === "multiple_choice") {
    const options = question.options
      .filter((option) => option.label.trim())
      .map((option) => ({ ...option, label: option.label.trim() }));
    return {
      ...common,
      type: "multiple_choice",
      options,
      correctOptionId: options.some(
        (option) => option.id === question.correctOptionId,
      )
        ? question.correctOptionId
        : (options[0]?.id ?? ""),
    };
  }
  if (question.type === "multiple_select") {
    const options = question.options
      .filter((option) => option.label.trim())
      .map((option) => ({ ...option, label: option.label.trim() }));
    const optionIds = new Set(options.map((option) => option.id));
    return {
      ...common,
      type: "multiple_select",
      options,
      correctOptionIds: question.correctOptionIds.filter((id) =>
        optionIds.has(id),
      ),
    };
  }
  if (question.type === "fill_blank") {
    return {
      ...common,
      type: "fill_blank",
      correctAnswer: question.correctAnswer.trim(),
      keypad: question.keypad,
      wordBank: question.wordBank
        ?.map((word) => word.trim())
        .filter(Boolean),
    };
  }
  if (question.type === "matching") {
    return {
      ...common,
      type: "matching",
      pairs: question.pairs.map((pair) => ({
        left: pair.left.trim(),
        right: pair.right.trim(),
        sentence: pair.sentence?.trim() || undefined,
      })),
      subType: question.subType,
    };
  }
  return { ...common, type: "true_false", correct: question.correct };
}

function validateDraft(quiz: Quiz): string[] {
  const errors: string[] = [];
  if (quiz.title.trim().length < 5) errors.push("Tên đề cần ít nhất 5 ký tự.");
  if (!quiz.topic.trim()) errors.push("Cần nhập tên chuyên đề.");
  if (quiz.questions.length < 1 || quiz.questions.length > 50) {
    errors.push("Bộ đề cần có từ 1 đến 50 câu hỏi.");
  }
  if (new Set(quiz.questions.map((question) => question.id)).size !== quiz.questions.length) {
    errors.push("Mã câu hỏi bị trùng. Hãy tải lại trang rồi thử lại.");
  }

  quiz.questions.forEach((question, index) => {
    const prefix = `Câu ${index + 1}`;
    if (question.prompt.trim().length < 5) {
      errors.push(`${prefix}: cần nhập câu hỏi (ít nhất 5 ký tự).`);
    }
    if (question.explanation.length > 2000) {
      errors.push(`${prefix}: phần giải thích tối đa 2000 ký tự.`);
    }
    if (question.imageUrl && !isAllowedImageUrl(question.imageUrl.trim())) {
      errors.push(`${prefix}: đường dẫn ảnh không hợp lệ.`);
    }
    if (question.type === "multiple_choice") {
      const options = question.options.filter((option) => option.label.trim());
      if (options.length < 2) {
        errors.push(`${prefix}: cần ít nhất 2 lựa chọn có nội dung.`);
      } else if (!options.some((option) => option.id === question.correctOptionId)) {
        errors.push(`${prefix}: cần chọn đáp án đúng.`);
      }
    }
    if (question.type === "multiple_select") {
      const options = question.options.filter((option) => option.label.trim());
      if (options.length < 2) {
        errors.push(`${prefix}: cần ít nhất 2 lựa chọn có nội dung.`);
      } else if (
        question.correctOptionIds.length === 0 ||
        !question.correctOptionIds.every((id) =>
          options.some((option) => option.id === id),
        )
      ) {
        errors.push(`${prefix}: cần chọn ít nhất một đáp án đúng.`);
      }
    }
    if (question.type === "fill_blank" && !question.correctAnswer.trim()) {
      errors.push(`${prefix}: cần nhập đáp án đúng.`);
    }
    if (
      question.type === "fill_blank" &&
      question.wordBank?.length &&
      (!question.wordBank
        .map((word) => word.trim().toLowerCase())
        .includes(question.correctAnswer.trim().toLowerCase()) ||
        new Set(
          question.wordBank.map((word) => word.trim().toLowerCase()),
        ).size !== question.wordBank.length)
    ) {
      errors.push(`${prefix}: ngân hàng từ cần có đáp án đúng và không trùng.`);
    }
    if (
      question.type === "matching" &&
      (question.pairs.length < 1 ||
        question.pairs.some((pair) => !pair.left.trim() || !pair.right.trim()) ||
        new Set(question.pairs.map((pair) => pair.left.trim())).size !==
          question.pairs.length ||
        new Set(question.pairs.map((pair) => pair.right.trim())).size !==
          question.pairs.length)
    ) {
      errors.push(`${prefix}: các cặp nối cần đủ nội dung và không bị trùng.`);
    }
  });

  return errors;
}

function QuizManagementContent() {
  const {
    quizzes,
    hydrated,
    updateQuiz,
    deleteQuiz,
    classSections,
    selectedClassSectionId,
  } = useApp();
  const { showToast } = useToast();
  const [subjectFilter, setSubjectFilter] = useState("");
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const [draft, setDraft] = useState<Quiz | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [newQuestionType, setNewQuestionType] =
    useState<QuestionType>("multiple_choice");

  const selectedGrade =
    classSections.find(
      (section) => section.id === selectedClassSectionId,
    )?.grade ?? null;
  const selectedGradeQuizCount = selectedGrade
    ? quizzes.filter((quiz) => quiz.grade === selectedGrade).length
    : 0;

  const filteredQuizzes = useMemo(
    () =>
      quizzes
        .filter(
          (quiz) =>
            (!subjectFilter || quiz.subject === subjectFilter) &&
            (!selectedClassSectionId ||
              quiz.grade ===
                classSections.find(
                  (section) => section.id === selectedClassSectionId,
                )?.grade),
        )
        .sort(
          (first, second) =>
            first.grade - second.grade ||
            first.subject.localeCompare(second.subject) ||
            first.sortOrder - second.sortOrder ||
            first.title.localeCompare(second.title),
        ),
    [classSections, quizzes, selectedClassSectionId, subjectFilter],
  );

  const selectQuiz = (quizId: string) => {
    if (quizId === selectedQuizId) return;
    if (
      isDirty &&
      !window.confirm("Bỏ các thay đổi chưa lưu để chuyển sang bộ đề khác?")
    ) {
      return;
    }
    const selected = quizzes.find((quiz) => quiz.id === quizId);
    setSelectedQuizId(quizId);
    setDraft(selected ? cloneQuiz(selected) : null);
    setIsDirty(false);
    setErrors([]);
  };

  const updateFilters = (subject: string) => {
    const matchesFilters = (quiz: Quiz) =>
      (!subject || quiz.subject === subject) &&
      (!selectedClassSectionId ||
        quiz.grade ===
          classSections.find(
            (section) => section.id === selectedClassSectionId,
          )?.grade);
    if (
      selectedQuizId &&
      !quizzes.some((quiz) => quiz.id === selectedQuizId && matchesFilters(quiz))
    ) {
      if (
        isDirty &&
        !window.confirm("Bỏ các thay đổi chưa lưu vì bộ đề không thuộc bộ lọc mới?")
      ) {
        return;
      }
      setSelectedQuizId("");
      setDraft(null);
      setIsDirty(false);
      setErrors([]);
    }
    setSubjectFilter(subject);
  };

  const updateQuizField = (
    field: "title" | "topic" | "description",
    value: string,
  ) => {
    setDraft((current) => (current ? { ...current, [field]: value } : current));
    setIsDirty(true);
  };

  const updateQuestion = (
    questionId: string,
    update: (question: Question) => Question,
  ) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            questions: current.questions.map((question) =>
              question.id === questionId ? update(question) : question,
            ),
          }
        : current,
    );
    setIsDirty(true);
  };

  const addQuestion = () => {
    if (!draft || draft.questions.length >= 50) {
      showToast("Mỗi bộ đề có thể có tối đa 50 câu hỏi.", "error");
      return;
    }
    setDraft((current) =>
      current
        ? {
            ...current,
            questions: [
              ...current.questions,
              createQuestion(current.id, newQuestionType),
            ],
          }
        : current,
    );
    setIsDirty(true);
  };

  const removeQuestion = (questionId: string) => {
    if (!draft || draft.questions.length <= 1) {
      showToast("Bộ đề cần có ít nhất một câu hỏi.", "error");
      return;
    }
    setDraft((current) =>
      current
        ? {
            ...current,
            questions: current.questions.filter(
              (question) => question.id !== questionId,
            ),
          }
        : current,
    );
    setIsDirty(true);
  };

  const saveDraft = async () => {
    if (!draft) return;
    const foundErrors = validateDraft(draft);
    setErrors(foundErrors);
    if (foundErrors.length > 0) {
      showToast("Hãy sửa các lỗi trước khi lưu bộ đề.", "error");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateQuiz(draft.id, {
        title: draft.title.trim(),
        topic: draft.topic.trim(),
        description: draft.description?.trim() || undefined,
        questions: draft.questions.map(normalizeQuestion),
      });
      setDraft(cloneQuiz(updated));
      setIsDirty(false);
      setErrors([]);
      showToast(`Đã lưu thay đổi cho “${updated.title}”.`, "success");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể cập nhật bộ đề.";
      showToast(message, "error");
      setErrors([message]);
    } finally {
      setIsSaving(false);
    }
  };

  const removeQuiz = async () => {
    if (!draft || isDeleting) return;
    if (
      !window.confirm(
        `Xóa bộ đề “${draft.title}”? Hành động này không thể hoàn tác.`,
      )
    ) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteQuiz(draft.id);
      setSelectedQuizId("");
      setDraft(null);
      setIsDirty(false);
      setErrors([]);
      showToast(`Đã xóa bộ đề “${draft.title}”.`, "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Không thể xóa bộ đề.",
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[26px] font-black md:text-[30px]">
              Quản lý bộ đề
            </h1>
            <p className="mt-1 text-[14px] font-semibold text-ink/60">
              Lọc theo môn và khối lớp, chọn đề để chỉnh sửa rồi lưu lại.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-xl bg-ink/5 px-3 py-2 text-[12px] font-extrabold text-ink/60">
              Tổng ngân hàng đề: {quizzes.length} bộ đề
            </span>
            {selectedGrade ? (
              <span className="rounded-xl bg-[#eef4ff] px-3 py-2 text-[12px] font-extrabold text-[#214ea5]">
                Lớp {selectedGrade}: {selectedGradeQuizCount} bộ đề
              </span>
            ) : null}
          </div>
          <Link href="/admin/quiz-builder">
            <Button type="button" variant="ghost" size="sm">
              <Plus size={16} /> Tạo đề mới
            </Button>
          </Link>
        </div>

        <Slab className="px-5 py-5">
          <div className="grid gap-3 md:grid-cols-2">
            <SelectInput
              label="Môn học"
              value={subjectFilter}
              onChange={updateFilters}
              options={[
                { value: "", label: "Tất cả môn học" },
                ...SUBJECT_LIST.map((subject) => ({
                  value: subject.id,
                  label: `${subject.emoji} ${subject.name}`,
                })),
              ]}
            />
            <SelectInput
              label="Chọn bộ đề"
              value={selectedQuizId}
              onChange={selectQuiz}
              options={[
                {
                  value: "",
                  label: filteredQuizzes.length
                    ? "Chọn một bộ đề..."
                    : "Không có đề phù hợp",
                },
                ...filteredQuizzes.map((quiz) => ({
                  value: quiz.id,
                  label: `Lớp ${quiz.grade} · ${SUBJECT_META[quiz.subject].name} · ${quiz.title}`,
                })),
              ]}
            />
          </div>
          {!hydrated ? (
            <Helper>Đang tải danh sách bộ đề...</Helper>
          ) : quizzes.length === 0 ? (
            <Helper>Chưa có bộ đề nào để quản lý.</Helper>
          ) : filteredQuizzes.length === 0 ? (
            <Helper>Không có bộ đề phù hợp với môn học và khối lớp đã chọn.</Helper>
          ) : null}
        </Slab>

        {draft ? (
          <>
            <Slab className="px-5 py-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[18px] font-black">Thông tin đề</h2>
                <span className="text-[12px] font-bold text-ink/50">
                  Lớp {draft.grade} · {SUBJECT_META[draft.subject].name} ·{" "}
                  {draft.questions.length} câu
                </span>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <TextInput
                  label="Tên đề"
                  value={draft.title}
                  onChange={(event) =>
                    updateQuizField("title", event.target.value)
                  }
                />
                <TextInput
                  label="Chuyên đề"
                  value={draft.topic}
                  onChange={(event) =>
                    updateQuizField("topic", event.target.value)
                  }
                />
                <div className="md:col-span-2">
                  <TextAreaInput
                    label="Mô tả"
                    value={draft.description ?? ""}
                    onChange={(event) =>
                      updateQuizField("description", event.target.value)
                    }
                    rows={2}
                  />
                </div>
              </div>
            </Slab>

            {draft.questions.map((question, index) => (
              <Slab key={question.id} className="px-5 py-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-black">
                      Câu {index + 1} · {QUESTION_TYPE_LABELS[question.type]}
                    </h2>
                    <p className="text-[11px] font-semibold text-ink/45">
                      ID: {question.id}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQuestion(question.id)}
                    aria-label={`Xóa câu ${index + 1}`}
                    className="grid size-10 shrink-0 place-items-center rounded-xl text-err transition-colors hover:bg-[#fdeeef]"
                  >
                    <Trash2 size={17} strokeWidth={2.5} />
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <TextAreaInput
                      label="Câu hỏi"
                      value={question.prompt}
                      onChange={(event) =>
                        updateQuestion(question.id, (current) => ({
                          ...current,
                          prompt: event.target.value,
                        }))
                      }
                      rows={2}
                    />
                  </div>
                  <TextInput
                    label="Hình minh họa / emoji"
                    value={question.stage ?? ""}
                    onChange={(event) =>
                      updateQuestion(question.id, (current) => ({
                        ...current,
                        stage: event.target.value,
                      }))
                    }
                  />
                  <TextInput
                    label="URL ảnh"
                    value={question.imageUrl ?? ""}
                    onChange={(event) =>
                      updateQuestion(question.id, (current) => ({
                        ...current,
                        imageUrl: event.target.value,
                      }))
                    }
                    helper="Nhập /images/... hoặc URL ảnh HTTPS công khai."
                  />
                  <TextInput
                    label="Gợi ý"
                    value={question.hint ?? ""}
                    onChange={(event) =>
                      updateQuestion(question.id, (current) => ({
                        ...current,
                        hint: event.target.value,
                      }))
                    }
                  />
                  <div className="md:col-span-2">
                    <TextAreaInput
                      label="Giải thích đáp án"
                      value={question.explanation}
                      onChange={(event) =>
                        updateQuestion(question.id, (current) => ({
                          ...current,
                          explanation: event.target.value,
                        }))
                      }
                      rows={2}
                    />
                  </div>
                </div>

                {question.type === "multiple_choice" ||
                question.type === "multiple_select" ? (
                  <div className="mt-4">
                    <p className="mb-2 text-[13px] font-extrabold">
                      {question.type === "multiple_select"
                        ? "Lựa chọn · đánh dấu tất cả đáp án đúng"
                        : "Lựa chọn · bấm dấu tròn để chọn đáp án đúng"}
                    </p>
                    <div className="space-y-2">
                      {question.options.map((option, optionIndex) => {
                        const correct =
                          question.type === "multiple_choice"
                            ? option.id === question.correctOptionId
                            : question.correctOptionIds.includes(option.id);
                        return (
                          <div
                            key={option.id}
                            className="flex items-center gap-2"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(question.id, (current) => {
                                  if (current.type === "multiple_choice") {
                                    return {
                                      ...current,
                                      correctOptionId: option.id,
                                    };
                                  }
                                  if (current.type === "multiple_select") {
                                    const selected =
                                      current.correctOptionIds.includes(
                                        option.id,
                                      );
                                    return {
                                      ...current,
                                      correctOptionIds: selected
                                        ? current.correctOptionIds.filter(
                                            (id) => id !== option.id,
                                          )
                                        : [
                                            ...current.correctOptionIds,
                                            option.id,
                                          ],
                                    };
                                  }
                                  return current;
                                })
                              }
                              aria-label={`Chọn lựa chọn ${optionIndex + 1} là đáp án đúng`}
                              aria-pressed={correct}
                              className={`grid size-10 shrink-0 place-items-center rounded-full border-2 font-black ${
                                correct
                                  ? "border-ok bg-ok-soft text-ok"
                                  : "border-ink/15 text-ink/45"
                              }`}
                            >
                              {correct ? (
                                <Check size={16} strokeWidth={3} />
                              ) : (
                                String.fromCharCode(65 + optionIndex)
                              )}
                            </button>
                            <input
                              value={option.label}
                              aria-label={`Lựa chọn ${optionIndex + 1}`}
                              onChange={(event) =>
                                updateQuestion(question.id, (current) =>
                                  current.type === "multiple_choice" ||
                                  current.type === "multiple_select"
                                    ? {
                                        ...current,
                                        options: current.options.map((item) =>
                                          item.id === option.id
                                            ? {
                                                ...item,
                                                label: event.target.value,
                                              }
                                            : item,
                                        ),
                                      }
                                    : current,
                                )
                              }
                              className="h-11 min-w-0 flex-1 rounded-xl border border-ink/12 bg-sheet px-3 text-[14px] font-bold outline-none focus:border-ink"
                            />
                            {question.options.length > 2 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuestion(question.id, (current) => {
                                    if (
                                      current.type !== "multiple_choice" &&
                                      current.type !== "multiple_select"
                                    ) {
                                      return current;
                                    }
                                    const options = current.options.filter(
                                      (item) => item.id !== option.id,
                                    );
                                    if (current.type === "multiple_choice") {
                                      return {
                                        ...current,
                                        options,
                                        correctOptionId:
                                          current.correctOptionId === option.id
                                            ? (options[0]?.id ?? "")
                                            : current.correctOptionId,
                                      };
                                    }
                                    const correctOptionIds =
                                      current.correctOptionIds.filter(
                                        (id) => id !== option.id,
                                      );
                                    return {
                                      ...current,
                                      options,
                                      correctOptionIds:
                                        correctOptionIds.length > 0
                                          ? correctOptionIds
                                          : options[0]
                                            ? [options[0].id]
                                            : [],
                                    };
                                  })
                                }
                                aria-label={`Xóa lựa chọn ${optionIndex + 1}`}
                                className="grid size-9 shrink-0 place-items-center rounded-lg text-ink/40 hover:bg-[#fdeeef] hover:text-err"
                              >
                                <Trash2 size={15} />
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                    {question.options.length < 4 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={() =>
                          updateQuestion(question.id, (current) =>
                            current.type === "multiple_choice" ||
                            current.type === "multiple_select"
                              ? {
                                  ...current,
                                  options: [
                                    ...current.options,
                                    {
                                      id: `${current.id}_o_${Date.now().toString(36)}`,
                                      label: "",
                                    },
                                  ],
                                }
                              : current,
                          )
                        }
                      >
                        <Plus size={15} /> Thêm lựa chọn
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {question.type === "true_false" ? (
                  <div className="mt-4">
                    <p className="mb-2 text-[13px] font-extrabold">Đáp án đúng</p>
                    <div className="flex gap-2">
                      {[
                        { value: true, label: "Đúng" },
                        { value: false, label: "Sai" },
                      ].map((choice) => (
                        <Button
                          key={choice.label}
                          type="button"
                          variant={
                            question.correct === choice.value ? "ink" : "ghost"
                          }
                          size="sm"
                          onClick={() =>
                            updateQuestion(question.id, (current) =>
                              current.type === "true_false"
                                ? { ...current, correct: choice.value }
                                : current,
                            )
                          }
                        >
                          {choice.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {question.type === "fill_blank" ? (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <TextInput
                      label="Đáp án đúng"
                      value={question.correctAnswer}
                      onChange={(event) =>
                        updateQuestion(question.id, (current) =>
                          current.type === "fill_blank"
                            ? { ...current, correctAnswer: event.target.value }
                            : current,
                        )
                      }
                    />
                    <TextInput
                      label="Ngân hàng từ (cách nhau bằng dấu phẩy)"
                      value={question.wordBank?.join(", ") ?? ""}
                      onChange={(event) =>
                        updateQuestion(question.id, (current) =>
                          current.type === "fill_blank"
                            ? {
                                ...current,
                                wordBank: event.target.value
                                  .split(",")
                                  .map((word) => word.trim())
                                  .filter(Boolean),
                              }
                            : current,
                        )
                      }
                    />
                    <SelectInput
                      label="Bàn phím trả lời"
                      value={question.keypad}
                      onChange={(value) =>
                        updateQuestion(question.id, (current) =>
                          current.type === "fill_blank"
                            ? {
                                ...current,
                                keypad: value === "letter" ? "letter" : "number",
                              }
                            : current,
                        )
                      }
                      options={[
                        { value: "number", label: "Bàn phím số" },
                        { value: "letter", label: "Bàn phím chữ" },
                      ]}
                    />
                  </div>
                ) : null}

                {question.type === "matching" ? (
                  <div className="mt-4">
                    <p className="mb-2 text-[13px] font-extrabold">Các cặp cần nối</p>
                    <div className="space-y-2">
                      {question.pairs.map((pair, pairIndex) => (
                        <div
                          key={`${question.id}-pair-${pairIndex}`}
                          className="grid gap-2 rounded-xl border border-ink/8 bg-sheet p-3 md:grid-cols-[1fr_1fr_1fr_auto]"
                        >
                          <TextInput
                            label="Vế trái"
                            value={pair.left}
                            onChange={(event) =>
                              updateQuestion(question.id, (current) =>
                                current.type === "matching"
                                  ? {
                                      ...current,
                                      pairs: current.pairs.map((item, index) =>
                                        index === pairIndex
                                          ? { ...item, left: event.target.value }
                                          : item,
                                      ),
                                    }
                                  : current,
                              )
                            }
                          />
                          <TextInput
                            label="Vế phải"
                            value={pair.right}
                            onChange={(event) =>
                              updateQuestion(question.id, (current) =>
                                current.type === "matching"
                                  ? {
                                      ...current,
                                      pairs: current.pairs.map((item, index) =>
                                        index === pairIndex
                                          ? { ...item, right: event.target.value }
                                          : item,
                                      ),
                                    }
                                  : current,
                              )
                            }
                          />
                          <TextInput
                            label="Câu mẫu (không bắt buộc)"
                            value={pair.sentence ?? ""}
                            onChange={(event) =>
                              updateQuestion(question.id, (current) =>
                                current.type === "matching"
                                  ? {
                                      ...current,
                                      pairs: current.pairs.map((item, index) =>
                                        index === pairIndex
                                          ? {
                                              ...item,
                                              sentence:
                                                event.target.value || undefined,
                                            }
                                          : item,
                                      ),
                                    }
                                  : current,
                              )
                            }
                          />
                          {question.pairs.length > 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(question.id, (current) =>
                                  current.type === "matching"
                                    ? {
                                        ...current,
                                        pairs: current.pairs.filter(
                                          (_, index) => index !== pairIndex,
                                        ),
                                      }
                                    : current,
                                )
                              }
                              aria-label={`Xóa cặp nối ${pairIndex + 1}`}
                              className="mt-7 grid size-9 place-items-center rounded-lg text-ink/40 hover:bg-[#fdeeef] hover:text-err"
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mt-2"
                      onClick={() =>
                        updateQuestion(question.id, (current) =>
                          current.type === "matching"
                            ? {
                                ...current,
                                pairs: [
                                  ...current.pairs,
                                  { left: "", right: "" },
                                ],
                              }
                            : current,
                        )
                      }
                    >
                      <Plus size={15} /> Thêm cặp nối
                    </Button>
                  </div>
                ) : null}
              </Slab>
            ))}

            <Slab className="flex flex-wrap items-end gap-3 px-5 py-4">
              <div className="min-w-[220px] flex-1">
                <SelectInput
                  label="Loại câu hỏi mới"
                  value={newQuestionType}
                  onChange={(value) =>
                    setNewQuestionType(value as QuestionType)
                  }
                  options={Object.entries(QUESTION_TYPE_LABELS).map(
                    ([value, label]) => ({ value, label }),
                  )}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addQuestion}
              >
                <Plus size={16} /> Thêm câu hỏi
              </Button>
            </Slab>

            {errors.length > 0 ? (
              <Slab className="border-err/25 bg-[#fdeeef] px-5 py-4">
                <p className="text-[14px] font-black text-err">
                  Có {errors.length} lỗi cần sửa
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] font-semibold text-err">
                  {errors.slice(0, 8).map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              </Slab>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Helper>
                Mã đề và mã các câu hiện có được giữ nguyên khi lưu.
              </Helper>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void removeQuiz()}
                  disabled={isDeleting || isSaving}
                  className="border-err/25 text-err hover:border-err/45 hover:bg-err/5"
                >
                  <Trash2 size={17} />
                  {isDeleting ? "Đang xóa..." : "Xóa bộ đề"}
                </Button>
                <Button
                  type="button"
                  onClick={saveDraft}
                  disabled={!isDirty || isSaving || isDeleting}
                >
                  <Save size={17} />
                  {isSaving ? "Đang lưu..." : "Lưu thay đổi"}
                </Button>
              </div>
            </div>
          </>
        ) : hydrated && quizzes.length > 0 ? (
          <Slab className="px-5 py-5">
            <p className="text-[15px] font-extrabold">
              {filteredQuizzes.length
                ? "Chọn môn học, khối lớp và bộ đề ở trên để bắt đầu chỉnh sửa."
                : "Không tìm thấy bộ đề phù hợp với bộ lọc hiện tại."}
            </p>
          </Slab>
        ) : null}
      </div>
    </AdminShell>
  );
}

export default function QuizManagementPage() {
  return (
    <RequireUser role="admin" allowStaff>
      <QuizManagementContent />
    </RequireUser>
  );
}
