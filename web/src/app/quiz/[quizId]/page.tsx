"use client";

import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CircleAlert,
  CircleHelp,
  Delete,
  LoaderCircle,
  RotateCcw,
  Timer,
  Trophy,
  Volume2,
  X,
} from "lucide-react";
import { RequireUser } from "@/components/layout/require-user";
import { Button } from "@/components/ui/button";
import { EmojiMedallion, ProgressBar } from "@/components/ui/bits";
import { formatClock } from "@/lib/scoring";
import { useApp } from "@/lib/store";
import { useToast } from "@/lib/toast";
import { SUBJECT_META } from "@/lib/subjects";
import {
  OPTION_LETTERS,
  answerForSubmission,
  buildLetterKeys,
  correctLabel,
  isCorrect,
  parseMatchingAnswer,
  parseMultipleSelectAnswer,
} from "@/lib/answers";
import { isStaffRole, type AnswerValue, type Question, type SpeechLang } from "@/lib/types";
import {
  buildUnresolvedWeakQuestionIdsByQuiz,
  buildWeakReviewQuestions,
} from "@/lib/weak-review";

/* Answer helpers live in @/lib/answers so the quiz player and result agree. */

function getSpeechVoices(
  synthesis: SpeechSynthesis,
): Promise<SpeechSynthesisVoice[]> {
  const voices = synthesis.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);

  return new Promise((resolve) => {
    function finish() {
      window.clearTimeout(timeoutId);
      synthesis.removeEventListener("voiceschanged", finish);
      resolve(synthesis.getVoices());
    }

    const timeoutId = window.setTimeout(finish, 1000);
    synthesis.addEventListener("voiceschanged", finish, { once: true });
  });
}

function findSpeechVoice(
  voices: SpeechSynthesisVoice[],
  language: SpeechLang,
): SpeechSynthesisVoice | undefined {
  const normalizedLanguage = language.toLowerCase();
  const languageBase = normalizedLanguage.split("-")[0];
  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalizedLanguage) ??
    voices.find((voice) => voice.lang.toLowerCase().split("-")[0] === languageBase)
  );
}

interface StoredQuizProgress {
  version: 1;
  index: number;
  draft: AnswerValue | null;
  phase: "answering" | "correct" | "wrong";
  retried: boolean;
  revealed: boolean;
  results: Record<string, boolean>;
  answers: Record<string, string>;
  selectedMatchingLeft: string | null;
  elapsed: number;
  optionOrders?: Record<string, string[]>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBooleanRecord(value: unknown): value is Record<string, boolean> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === "boolean")
  );
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === "string")
  );
}

function isStringArrayRecord(
  value: unknown,
): value is Record<string, string[]> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (item) =>
        Array.isArray(item) && item.every((entry) => typeof entry === "string"),
    )
  );
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidOptionOrder(question: Question, order: string[] | undefined) {
  return (
    (question.type === "multiple_choice" ||
      question.type === "multiple_select") &&
    order !== undefined &&
    order.length === question.options.length &&
    new Set(order).size === order.length &&
    order.every((id) => question.options.some((option) => option.id === id))
  );
}

function createOptionOrders(
  questions: Question[],
  shuffle: boolean,
  previousOrders: Record<string, string[]> = {},
  questionKeys: string[] = questions.map((question) => question.id),
): Record<string, string[]> {
  return questions.reduce<Record<string, string[]>>((orders, question, index) => {
    if (
      question.type !== "multiple_choice" &&
      question.type !== "multiple_select"
    ) {
      return orders;
    }

    const questionKey = questionKeys[index] ?? question.id;
    const optionIds = question.options.map((option) => option.id);
    const previousOrder = previousOrders[questionKey];
    if (shuffle) {
      for (let i = optionIds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [optionIds[i], optionIds[j]] = [optionIds[j], optionIds[i]];
      }
      if (
        question.type === "multiple_choice" &&
        isValidOptionOrder(question, previousOrder)
      ) {
        const previousCorrectIndex = previousOrder.indexOf(
          question.correctOptionId,
        );
        const correctIndex = optionIds.indexOf(question.correctOptionId);
        if (
          correctIndex >= 0 &&
          correctIndex === previousCorrectIndex &&
          optionIds.length > 1
        ) {
          const swapIndex = (correctIndex + 1) % optionIds.length;
          [optionIds[correctIndex], optionIds[swapIndex]] = [
            optionIds[swapIndex],
            optionIds[correctIndex],
          ];
        }
      } else if (
        optionIds.length > 1 &&
        optionIds.every((id, index) => id === question.options[index].id)
      ) {
        const firstOptionId = optionIds.shift();
        if (firstOptionId !== undefined) optionIds.push(firstOptionId);
      }
    }

    orders[questionKey] = optionIds;
    return orders;
  }, {});
}

function mergeOptionOrders(
  questions: Question[],
  savedOrders: Record<string, string[]>,
  questionKeys: string[] = questions.map((question) => question.id),
): Record<string, string[]> {
  const orders = createOptionOrders(questions, true, savedOrders, questionKeys);
  for (const [index, question] of questions.entries()) {
    const questionKey = questionKeys[index] ?? question.id;
    const savedOrder = savedOrders[questionKey];
    if (isValidOptionOrder(question, savedOrder)) {
      orders[questionKey] = savedOrder;
    }
  }
  return orders;
}

function orderedOptions(question: Question, order: string[] | undefined) {
  if (
    question.type !== "multiple_choice" &&
    question.type !== "multiple_select"
  ) {
    return [];
  }
  if (!order || !isValidOptionOrder(question, order)) {
    return question.options;
  }

  const optionsById = new Map(
    question.options.map((option) => [option.id, option] as const),
  );
  return order.flatMap((id) => {
    const option = optionsById.get(id);
    return option ? [option] : [];
  });
}

function parseStoredQuizProgress(
  serialized: string,
  questionCount: number,
): StoredQuizProgress | null {
  const value: unknown = JSON.parse(serialized);
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    typeof value.index !== "number" ||
    !Number.isInteger(value.index) ||
    value.index < 0 ||
    value.index >= questionCount ||
    !(
      value.draft === null ||
      typeof value.draft === "string" ||
      typeof value.draft === "boolean"
    ) ||
    (value.phase !== "answering" &&
      value.phase !== "correct" &&
      value.phase !== "wrong") ||
    typeof value.retried !== "boolean" ||
    typeof value.revealed !== "boolean" ||
    !isBooleanRecord(value.results) ||
    !isStringRecord(value.answers) ||
    (value.optionOrders !== undefined &&
      !isStringArrayRecord(value.optionOrders)) ||
    (value.selectedMatchingLeft !== null &&
      typeof value.selectedMatchingLeft !== "string") ||
    typeof value.elapsed !== "number" ||
    !Number.isFinite(value.elapsed) ||
    value.elapsed < 0
  ) {
    return null;
  }
  return {
    version: 1,
    index: value.index,
    draft: value.draft,
    phase: value.phase,
    retried: value.retried,
    revealed: value.revealed,
    results: value.results,
    answers: value.answers,
    selectedMatchingLeft: value.selectedMatchingLeft,
    elapsed: value.elapsed,
    optionOrders: isStringArrayRecord(value.optionOrders)
      ? value.optionOrders
      : undefined,
  };
}

function QuizContent() {
  const params = useParams<{ quizId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    currentUser,
    quizzes,
    attempts,
    settings,
    recordAttempt,
    recordAttempts,
  } = useApp();
  const { showToast } = useToast();
  const weakMode = searchParams.get("weak") === "1";

  const quiz = quizzes.find((q) => q.id === params.quizId);
  const subject = quiz ? SUBJECT_META[quiz.subject] : null;
  const isEnglishQuiz = subject?.id === "tieng-anh";
  const isPracticePreview =
    isStaffRole(currentUser?.role) ||
    (currentUser?.role === "student" &&
      quiz?.grade !== undefined &&
      quiz.grade !== currentUser.grade);

  useEffect(() => {
    if (!quiz || currentUser?.role !== "student" || isPracticePreview) return;

    const ping = async (action: "start" | "heartbeat") => {
      try {
        const response = await fetch("/api/student/quiz-progress", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quizId: quiz.id, action }),
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as
            | { error?: string }
            | null;
          console.error(
            "Không thể cập nhật trạng thái làm bài:",
            payload?.error ?? response.status,
          );
        }
      } catch (error) {
        console.error("Không thể cập nhật trạng thái làm bài:", error);
      }
    };

    void ping("start");
  }, [isPracticePreview, quiz, currentUser?.role]);
  const copy = useMemo(
    () =>
      isEnglishQuiz
        ? {
            missingPractice: "Practice not found",
            loading: "Loading your practice...",
            home: "Home",
            exit: "Exit",
            question: "Question",
            of: "of",
            weakTopic: "Review tricky questions",
            staffPreview: "Teacher preview. This practice run will not be saved.",
            subject: "English",
            listenQuestion: "Listen to the question",
            chooseAnswer: "Choose an answer",
            chooseMultipleAnswers: "Select all correct answers",
            chooseTrueFalse: "Choose True or False",
            true: "True",
            false: "False",
            answer: "Your answer",
            deleteCharacter: "Delete one character",
            clearAnswer: "Clear answer",
            spaceKey: "Space",
            matchInstruction: "Choose an item, then choose who it belongs to.",
            item: "Item",
            owner: "Owner",
            hint: "Hint",
            readHint: "Read hint",
            hideHint: "Hide hint",
            showHint: "Show hint",
            matchAll: "Match every item to continue.",
            check: "Check",
            scoreNote:
              "Your first answer counts for your score. You can try again to learn.",
            correct: "You got it right!",
            seeResults: "See results",
            nextQuestion: "Next question",
            hearAnswer: "Hear the answer",
            wrongAgain: "Not quite. Try once more!",
            wrong: "Not quite. Try again!",
            correctAnswer: "The correct answer is",
            fallbackHint: "Read the question again and try another answer.",
            tryAgain: "Try again",
            seeAnswer: "See answer",
            exitTitle: "Leave this quiz?",
            exitMessage:
              "If you have started, your progress is saved on this device. You can continue later.",
            resumed: "Your saved progress has been restored.",
            startOver: "Start over",
            storageIssue:
              "Progress could not be saved in this browser. Keep this page open or finish before leaving.",
            stay: "Keep going",
            leave: "Leave quiz",
            unsupportedSpeech: "This browser does not support text-to-speech.",
            noVietnameseVoice:
              "This device does not have a Vietnamese voice installed.",
            previewComplete:
              "Teacher preview complete. This practice run was not saved.",
            resultSaveFailure: "Could not save your result.",
            updatingResult: "Updating result...",
            resultSent: "Result submitted.",
          }
        : {
            missingPractice: "Không tìm thấy bài luyện tập",
            loading: "Đang tải bài luyện tập...",
            home: "Về trang chủ",
            exit: "Thoát",
            question: "Câu",
            of: "/",
            weakTopic: "Ôn câu hay sai",
            staffPreview:
              "Chế độ xem thử dành cho giáo viên/quản trị. Lượt làm thử sẽ không được lưu vào kết quả học sinh.",
            subject: subject?.name ?? "Môn học",
            listenQuestion: "Nghe đọc câu hỏi",
            chooseAnswer: "Chọn đáp án",
            chooseMultipleAnswers: "Chọn tất cả đáp án đúng",
            chooseTrueFalse: "Chọn Đúng hoặc Sai",
            true: "Đúng",
            false: "Sai",
            answer: "Đáp án của bé",
            deleteCharacter: "Xoá một ký tự",
            clearAnswer: "Xoá hết",
            spaceKey: "Khoảng trắng",
            matchInstruction:
              "Chọn một đồ vật bên trái, sau đó chọn chủ nhân bên phải.",
            item: "Đồ vật",
            owner: "Chủ nhân",
            hint: "Gợi ý",
            readHint: "Đọc gợi ý",
            hideHint: "Ẩn gợi ý",
            showHint: "Xem gợi ý",
            matchAll: "Ghép đúng tất cả các cặp để tiếp tục.",
            check: "Kiểm tra",
            scoreNote:
              "Lượt trả lời đầu tiên được tính điểm. Bé vẫn có thể thử lại để luyện tập.",
            correct: "Giỏi quá! Chính xác rồi 🎉",
            seeResults: "Xem Kết Quả",
            nextQuestion: "Câu Tiếp Theo",
            hearAnswer: "Nghe đáp án",
            wrongAgain: "Chưa đúng rồi, thử lại lần nữa nhé! 💡",
            wrong: "Chưa đúng rồi, thử suy nghĩ lại nhé! 💡",
            correctAnswer: "Đáp án đúng là",
            fallbackHint: "Bé đọc lại câu hỏi rồi chọn một đáp án khác nhé.",
            tryAgain: "Thử lại",
            seeAnswer: "Xem đáp án",
            exitTitle: "Thoát bài làm?",
            exitMessage:
              "Nếu đã bắt đầu làm bài, tiến độ sẽ được lưu trên thiết bị này để bé tiếp tục sau.",
            resumed: "Đã khôi phục tiến độ đã lưu trên thiết bị này.",
            startOver: "Bắt đầu lại",
            storageIssue:
              "Không thể lưu tiến độ trên trình duyệt này. Bé hãy hoàn thành bài trước khi rời trang.",
            stay: "Ở lại làm bài",
            leave: "Thoát ra",
            unsupportedSpeech: "Trình duyệt này không hỗ trợ đọc văn bản.",
            noVietnameseVoice:
              "Thiết bị chưa có giọng đọc tiếng Việt. Hãy cài hoặc bật giọng đọc Tiếng Việt trong cài đặt giọng nói của thiết bị.",
            previewComplete: "Đã hoàn thành lượt xem thử. Kết quả không được lưu.",
            resultSaveFailure: "Không thể lưu kết quả.",
            updatingResult: "Đang cập nhật kết quả...",
            resultSent: "Đã gửi kết quả.",
          },
    [isEnglishQuiz, subject?.name],
  );

  const weakQuestionIdsByQuiz = useMemo(() => {
    if (!currentUser || !quiz) return new Map<string, Set<string>>();
    const subjectQuizzes = quizzes.filter(
      (item) =>
        item.subject === quiz.subject && item.grade === quiz.grade,
    );
    const subjectAttempts = attempts.filter(
      (attempt) =>
        attempt.userId === currentUser.id &&
        attempt.subject === quiz.subject &&
        attempt.grade === quiz.grade,
    );
    return buildUnresolvedWeakQuestionIdsByQuiz(
      subjectAttempts,
      subjectQuizzes,
      currentUser.id,
    );
  }, [attempts, currentUser, quiz, quizzes]);

  const questionEntries = useMemo(() => {
    if (!quiz) return [];
    if (weakMode) {
      return buildWeakReviewQuestions(
        quizzes,
        quiz.subject,
        quiz.grade,
        weakQuestionIdsByQuiz,
      );
    }
    return quiz.questions.map((question) => ({ quiz, question }));
  }, [quizzes, quiz, weakMode, weakQuestionIdsByQuiz]);
  const questions = useMemo(
    () => questionEntries.map((entry) => entry.question),
    [questionEntries],
  );
  const questionKeys = useMemo(
    () =>
      questionEntries.map(({ quiz: sourceQuiz, question: sourceQuestion }) =>
        `${sourceQuiz.id}:${sourceQuestion.id}`,
      ),
    [questionEntries],
  );
  const progressStorageKey =
    currentUser && quiz
      ? `school-practice:quiz-progress:v1:${currentUser.id}:${quiz.id}:${weakMode ? "weak" : "all"}`
      : null;
  const submissionIdStorageKey = progressStorageKey
    ? `${progressStorageKey}:submission-id`
    : null;
  const optionOrderHistoryKey = progressStorageKey
    ? `${progressStorageKey}:last-option-orders`
    : null;

  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<AnswerValue | null>(null);
  const [phase, setPhase] = useState<"answering" | "correct" | "wrong">("answering");
  const [isSubmittingResult, setIsSubmittingResult] = useState(false);
  const [optionOrders, setOptionOrders] = useState<Record<string, string[]>>({});
  const [selectedMatchingLeft, setSelectedMatchingLeft] = useState<string | null>(null);
  const [matchingWrong, setMatchingWrong] = useState<{
    left: string;
    right: string;
  } | null>(null);
  const [retried, setRetried] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [exitOpen, setExitOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [failedImageQuestionId, setFailedImageQuestionId] = useState<string | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [restoredProgress, setRestoredProgress] = useState(false);
  const [progressStorageError, setProgressStorageError] = useState(false);

  useEffect(() => {
    if (!quiz || currentUser?.role !== "student" || questions.length === 0) {
      return;
    }

    const progressPct = Math.round(((index + 1) / questions.length) * 100);
    const ping = async () => {
      try {
        const response = await fetch("/api/student/quiz-progress", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quizId: quiz.id,
            action: "heartbeat",
            progressPct,
          }),
        });
        if (!response.ok) {
          console.error(
            "Không thể cập nhật phần trăm làm bài:",
            response.status,
          );
        }
      } catch (error) {
        console.error("Không thể cập nhật phần trăm làm bài:", error);
      }
    };

    void ping();
    const interval = window.setInterval(() => {
      void ping();
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [currentUser?.role, index, questions.length, quiz]);

  const resultsRef = useRef<Record<string, boolean>>({});
  const answersRef = useRef<Record<string, string>>({});
  const submissionIdsRef = useRef(new Map<string, string>());
  const startRef = useRef(Date.now());
  const finishedRef = useRef(false);
  const skipNextIndexResetRef = useRef(false);
  const matchingWrongTimeoutRef = useRef<number | null>(null);
  const speechRequestRef = useRef(0);
  const matchingContainerRef = useRef<HTMLDivElement | null>(null);
  const matchingLeftRefs = useRef(new Map<string, HTMLButtonElement>());
  const matchingRightRefs = useRef(new Map<string, HTMLButtonElement>());
  const [matchingLines, setMatchingLines] = useState<
    { left: string; right: string; x1: number; y1: number; x2: number; y2: number }[]
  >([]);

  const question: Question | undefined = questions[index];
  const questionKey = questionKeys[index] ?? question?.id;
  const matchingSelection =
    question?.type === "matching" ? parseMatchingAnswer(draft) : {};
  useEffect(() => {
    if (question?.type !== "matching" || !matchingContainerRef.current) {
      setMatchingLines([]);
      return;
    }

    const updateLines = () => {
      const container = matchingContainerRef.current;
      if (!container) return;
      const containerRect = container.getBoundingClientRect();
      const selection = parseMatchingAnswer(draft);
      const lines = Object.entries(selection)
        .map(([left, right]) => {
          const leftRect = matchingLeftRefs.current
            .get(left)
            ?.getBoundingClientRect();
          const rightRect = matchingRightRefs.current
            .get(right)
            ?.getBoundingClientRect();
          if (!leftRect || !rightRect) return null;
          return {
            left,
            right,
            x1: leftRect.right - containerRect.left,
            y1: leftRect.top + leftRect.height / 2 - containerRect.top,
            x2: rightRect.left - containerRect.left,
            y2: rightRect.top + rightRect.height / 2 - containerRect.top,
          };
        })
        .filter((line): line is NonNullable<typeof line> => Boolean(line));
      setMatchingLines(lines);
    };

    const frame = window.requestAnimationFrame(updateLines);
    window.addEventListener("resize", updateLines);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateLines);
    };
  }, [draft, question]);
  const displayedOptions = question
    ? orderedOptions(question, questionKey ? optionOrders[questionKey] : undefined)
    : [];

  const saveOptionOrderHistory = useCallback(
    (orders: Record<string, string[]>) => {
      if (!optionOrderHistoryKey) return;
      try {
        window.localStorage.setItem(
          optionOrderHistoryKey,
          JSON.stringify(orders),
        );
      } catch {
        setProgressStorageError(true);
      }
    },
    [optionOrderHistoryKey],
  );

  const createNextOptionOrders = useCallback(() => {
    let previousOrders: Record<string, string[]> = {};
    if (optionOrderHistoryKey) {
      try {
        const serialized = window.localStorage.getItem(optionOrderHistoryKey);
        if (serialized !== null) {
          const saved: unknown = JSON.parse(serialized);
          if (isStringArrayRecord(saved)) previousOrders = saved;
        }
      } catch {
        setProgressStorageError(true);
      }
    }

    const orders = createOptionOrders(
      questions,
      true,
      previousOrders,
      questionKeys,
    );
    saveOptionOrderHistory(orders);
    return orders;
  }, [optionOrderHistoryKey, questions, questionKeys, saveOptionOrderHistory]);

  useEffect(() => {
    if (!progressStorageKey) return;
    submissionIdsRef.current.clear();
    skipNextIndexResetRef.current = false;
    setSessionLoaded(false);
    setRestoredProgress(false);
    setProgressStorageError(false);
    setIndex(0);
    setDraft(null);
    setPhase("answering");
    setSelectedMatchingLeft(null);
    setMatchingWrong(null);
    setRetried(false);
    setRevealed(false);
    setHintOpen(false);
    setElapsed(0);
    setOptionOrders({});
    resultsRef.current = {};
    answersRef.current = {};
    startRef.current = Date.now();
    finishedRef.current = false;

    if (questions.length === 0) {
      setSessionLoaded(true);
      return;
    }

    let restored = false;
    try {
      const serialized = window.localStorage.getItem(progressStorageKey);
      if (serialized !== null) {
        const saved = parseStoredQuizProgress(serialized, questions.length);
        if (saved === null) {
          window.localStorage.removeItem(progressStorageKey);
        } else {
          const hasProgress =
            saved.index > 0 ||
            saved.draft !== null ||
            Object.keys(saved.optionOrders ?? {}).length > 0 ||
            saved.selectedMatchingLeft !== null ||
            Object.keys(saved.results).length > 0 ||
            saved.retried ||
            saved.revealed ||
            saved.phase !== "answering";
          if (hasProgress) {
            const restoredOrders = saved.optionOrders
              ? mergeOptionOrders(questions, saved.optionOrders, questionKeys)
              : createOptionOrders(questions, false, {}, questionKeys);
            setOptionOrders(restoredOrders);
            saveOptionOrderHistory(restoredOrders);
            restored = true;
            skipNextIndexResetRef.current = true;
            resultsRef.current = saved.results;
            answersRef.current = saved.answers;
            setIndex(saved.index);
            setDraft(saved.draft);
            setPhase(saved.phase);
            setSelectedMatchingLeft(saved.selectedMatchingLeft);
            setRetried(saved.retried);
            setRevealed(saved.revealed);
            setElapsed(Math.floor(saved.elapsed));
            startRef.current = Date.now() - saved.elapsed * 1000;
            setRestoredProgress(true);
          } else {
            window.localStorage.removeItem(progressStorageKey);
          }
        }
      }
    } catch {
      setProgressStorageError(true);
    }
    if (!restored) setOptionOrders(createNextOptionOrders());
    setSessionLoaded(true);
  }, [
    createNextOptionOrders,
    progressStorageKey,
    questionKeys,
    questions,
    saveOptionOrderHistory,
  ]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!sessionLoaded) return;
    if (skipNextIndexResetRef.current) {
      skipNextIndexResetRef.current = false;
      return;
    }
    setDraft(null);
    setPhase("answering");
    setSelectedMatchingLeft(null);
    setMatchingWrong(null);
    if (matchingWrongTimeoutRef.current !== null) {
      window.clearTimeout(matchingWrongTimeoutRef.current);
      matchingWrongTimeoutRef.current = null;
    }
    setRetried(false);
    setRevealed(false);
    setHintOpen(false);
  }, [index, sessionLoaded]);

  useEffect(() => {
    if (!sessionLoaded || !progressStorageKey || finishedRef.current) return;
    const hasProgress =
      index > 0 ||
      draft !== null ||
      Object.keys(optionOrders).length > 0 ||
      selectedMatchingLeft !== null ||
      Object.keys(resultsRef.current).length > 0 ||
      retried ||
      revealed ||
      phase !== "answering";
    try {
      if (!hasProgress) {
        window.localStorage.removeItem(progressStorageKey);
      } else {
        const progress: StoredQuizProgress = {
          version: 1,
          index,
          draft,
          phase,
          retried,
          revealed,
          results: resultsRef.current,
          answers: answersRef.current,
          selectedMatchingLeft,
          elapsed,
          optionOrders,
        };
        window.localStorage.setItem(progressStorageKey, JSON.stringify(progress));
        setProgressStorageError(false);
      }
    } catch {
      setProgressStorageError(true);
    }
  }, [
    draft,
    elapsed,
    index,
    optionOrders,
    phase,
    progressStorageKey,
    retried,
    revealed,
    selectedMatchingLeft,
    sessionLoaded,
  ]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        speechRequestRef.current += 1;
        window.speechSynthesis.cancel();
      }
      if (matchingWrongTimeoutRef.current !== null) {
        window.clearTimeout(matchingWrongTimeoutRef.current);
      }
    };
  }, []);

  const speak = useCallback(
    async (text: string, language?: SpeechLang) => {
      if (!settings.quizPlayer.enableTts) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        showToast(copy.unsupportedSpeech, "error");
        return;
      }

      const requestId = ++speechRequestRef.current;
      const synthesis = window.speechSynthesis;
      synthesis.cancel();
      const utteranceLanguage =
        language ?? question?.speechLang ?? subject?.speechLang ?? "vi-VN";
      const voices = await getSpeechVoices(synthesis);
      if (requestId !== speechRequestRef.current) return;

      const voice = findSpeechVoice(voices, utteranceLanguage);
      if (utteranceLanguage.toLowerCase().startsWith("vi") && !voice) {
        showToast(
          copy.noVietnameseVoice,
          "error",
        );
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = utteranceLanguage;
      if (voice) utterance.voice = voice;
      utterance.rate = 0.85;
      synthesis.speak(utterance);
    },
    [
      copy,
      question?.speechLang,
      settings.quizPlayer.enableTts,
      showToast,
      subject?.speechLang,
    ],
  );

  const letterKeys = useMemo(
    () =>
      question?.type === "fill_blank" && question.keypad === "letter"
        ? buildLetterKeys(question.correctAnswer, questionKey ?? question.id)
        : [],
    [question, questionKey],
  );
  const matchingRightOptions = useMemo(
    () =>
      question?.type === "matching"
        ? question.pairs.map((pair) => pair.right).sort((a, b) => a.localeCompare(b))
        : [],
    [question],
  );

  const clearSavedProgress = useCallback(() => {
    submissionIdsRef.current.clear();
    if (!progressStorageKey) return;
    try {
      window.localStorage.removeItem(progressStorageKey);
      const submissionStoragePrefix = `${progressStorageKey}:submission-id`;
      const submissionStorageKeys: string[] = [];
      for (let index = 0; index < window.localStorage.length; index += 1) {
        const key = window.localStorage.key(index);
        if (key?.startsWith(submissionStoragePrefix)) {
          submissionStorageKeys.push(key);
        }
      }
      for (const key of submissionStorageKeys) {
        window.localStorage.removeItem(key);
      }
      setRestoredProgress(false);
      setProgressStorageError(false);
    } catch {
      setProgressStorageError(true);
      showToast(copy.storageIssue, "error");
    }
  }, [
    copy.storageIssue,
    progressStorageKey,
    showToast,
  ]);

  const getSubmissionId = useCallback((storageKey: string) => {
    let submissionId = submissionIdsRef.current.get(storageKey);
    if (!submissionId) {
      try {
        const stored = window.localStorage.getItem(storageKey);
        if (stored && UUID_PATTERN.test(stored)) submissionId = stored;
      } catch {
        setProgressStorageError(true);
      }
    }
    if (!submissionId) submissionId = window.crypto.randomUUID();
    submissionIdsRef.current.set(storageKey, submissionId);
    try {
      window.localStorage.setItem(storageKey, submissionId);
    } catch {
      setProgressStorageError(true);
    }
    return submissionId;
  }, []);

  const startOver = useCallback(() => {
    clearSavedProgress();
    resultsRef.current = {};
    answersRef.current = {};
    finishedRef.current = false;
    startRef.current = Date.now();
    setIndex(0);
    setDraft(null);
    setPhase("answering");
    setOptionOrders(createNextOptionOrders());
    setSelectedMatchingLeft(null);
    setRetried(false);
    setRevealed(false);
    setElapsed(0);
    setRestoredProgress(false);
  }, [clearSavedProgress, createNextOptionOrders]);

  const finish = useCallback(async () => {
    if (!quiz || !currentUser || finishedRef.current) return;
    finishedRef.current = true;
    setIsSubmittingResult(true);

    if (isPracticePreview) {
      clearSavedProgress();
      showToast(copy.previewComplete, "info");
      router.push(`/subjects/${quiz.subject}`);
      return;
    }

    const duration = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));

    try {
      showToast(copy.updatingResult, "info");
      if (weakMode) {
        const groups = new Map<
          string,
          { sourceQuiz: typeof quiz; questionIds: string[]; answers: Record<string, string> }
        >();
        questionEntries.forEach(({ quiz: sourceQuiz, question: sourceQuestion }, index) => {
          const group = groups.get(sourceQuiz.id) ?? {
            sourceQuiz,
            questionIds: [],
            answers: {},
          };
          group.questionIds.push(sourceQuestion.id);
          const answer = answersRef.current[questionKeys[index]];
          if (answer !== undefined) group.answers[sourceQuestion.id] = answer;
          groups.set(sourceQuiz.id, group);
        });

        const groupedAttempts = [...groups.values()];
        let recordedDuration = 0;
        const attemptDrafts = groupedAttempts.map((group, groupIndex) => {
          const groupDuration =
            groupIndex === groupedAttempts.length - 1
              ? duration - recordedDuration
              : Math.floor(
                  (duration * group.questionIds.length) / questions.length,
                );
          recordedDuration += groupDuration;
          return {
            userId: currentUser.id,
            submissionId: getSubmissionId(
              `${submissionIdStorageKey ?? ""}:${encodeURIComponent(group.sourceQuiz.id)}`,
            ),
            quizId: group.sourceQuiz.id,
            grade: group.sourceQuiz.grade,
            subject: group.sourceQuiz.subject,
            durationSeconds: groupDuration,
            answersSnapshot: group.answers,
            questionIds: group.questionIds,
          };
        });
        await recordAttempts(attemptDrafts);
      } else {
        const answersSnapshot = Object.fromEntries(
          questionEntries.flatMap(({ question: sourceQuestion }, index) => {
            const answer = answersRef.current[questionKeys[index]];
            return answer === undefined
              ? []
              : [[sourceQuestion.id, answer] as const];
          }),
        );
        await recordAttempt({
          userId: currentUser.id,
          submissionId: getSubmissionId(submissionIdStorageKey ?? ""),
          quizId: quiz.id,
          grade: quiz.grade,
          subject: quiz.subject,
          durationSeconds: duration,
          answersSnapshot,
          questionIds: questionEntries.map((entry) => entry.question.id),
        });
      }
      clearSavedProgress();
      showToast(copy.resultSent, "success");
      router.push(
        weakMode ? `/subjects/${quiz.subject}` : `/quiz/${quiz.id}/result`,
      );
    } catch (error) {
      finishedRef.current = false;
      setIsSubmittingResult(false);
      showToast(
        error instanceof Error ? error.message : copy.resultSaveFailure,
        "error",
      );
    }
  }, [
    clearSavedProgress,
    copy,
    currentUser,
    getSubmissionId,
    isPracticePreview,
    questionEntries,
    questionKeys,
    questions,
    quiz,
    recordAttempt,
    recordAttempts,
    router,
    showToast,
    submissionIdStorageKey,
    weakMode,
  ]);

  if (!quiz || !subject || questions.length === 0) {
    return (
      <div className="grid min-h-screen place-items-center bg-page px-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-[19px] font-black">{copy.missingPractice}</p>
          <Link href="/dashboard">
            <Button variant="ghost">{copy.home}</Button>
          </Link>
        </div>
      </div>
    );
  }
  if (!sessionLoaded) {
    return (
      <div className="grid min-h-screen place-items-center bg-page px-5">
        <p className="text-[16px] font-bold text-ink/60">{copy.loading}</p>
      </div>
    );
  }
  if (!question) {
    return (
      <div className="grid min-h-screen place-items-center bg-page px-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-[19px] font-black">{copy.missingPractice}</p>
          <Link href="/dashboard">
            <Button variant="ghost">{copy.home}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const progress = Math.round(((index + 1) / questions.length) * 100);
  const isLast = index === questions.length - 1;
  const matchingComplete =
    question.type !== "matching" ||
    question.pairs.every((pair) => matchingSelection[pair.left] !== undefined);
  const multipleSelectComplete =
    question.type !== "multiple_select" ||
    parseMultipleSelectAnswer(draft).length > 0;
  const selectedMultipleOptionIds = new Set(
    parseMultipleSelectAnswer(draft),
  );
  const canCheck =
    draft !== null &&
    phase === "answering" &&
    matchingComplete &&
    multipleSelectComplete;

  const check = () => {
    if (draft === null) return;
    const ok = isCorrect(question, draft);
    // Score and the recorded answer come from the first submission only;
    // a retry helps learning but must not rewrite the attempt.
    if (questionKey && !(questionKey in resultsRef.current)) {
      resultsRef.current[questionKey] = ok;
      answersRef.current[questionKey] = answerForSubmission(question, draft);
    }
    setPhase(ok ? "correct" : "wrong");
  };

  const next = () => {
    if (isLast) {
      finish();
      return;
    }
    setIndex((i) => i + 1);
  };

  return (
    <div className="h-[100dvh] overflow-hidden bg-page">
      <div className="mx-auto flex h-full w-full max-w-[1000px] min-h-0 flex-col px-3.5 pb-2 md:px-6 md:pb-3">
        <div className="flex h-[56px] shrink-0 items-center gap-2.5 md:h-[68px] md:gap-5">
          <button
            type="button"
            onClick={() => setExitOpen(true)}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-ink/8 bg-white px-3 text-[13.5px] font-extrabold text-ink/70 transition-[transform,border-color,color] hover:-translate-y-px hover:border-ink/22 hover:text-ink md:text-[14.5px]"
          >
            <X size={17} strokeWidth={2.5} aria-hidden />
            {copy.exit}
          </button>

          <div className="mx-auto flex min-w-0 flex-1 flex-col gap-1.5 md:max-w-[460px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[12.5px] font-extrabold md:text-[14px]">
                {copy.question} {index + 1} {copy.of} {questions.length}
              </span>
              <span className="num hidden text-[12.5px] font-semibold text-ink/55 md:inline">
                {weakMode ? copy.weakTopic : quiz.topic}
              </span>
            </div>
            <ProgressBar
              value={progress}
              color={subject.color}
              withMarker
              className="h-2.5"
            />
          </div>

          {settings.quizPlayer.showTimer ? (
            <span className="num inline-flex h-12 shrink-0 items-center gap-2 rounded-xl border border-ink/8 bg-white px-3 text-[14px] font-semibold md:px-3.5 md:text-[16px]">
              <Timer size={17} strokeWidth={2.25} className="text-ink/60" aria-hidden />
              {formatClock(elapsed)}
            </span>
          ) : null}
        </div>

        <p className="mb-2 shrink-0 text-center text-[11.5px] font-semibold text-ink/55 md:text-[12.5px]">
          {copy.scoreNote}
        </p>

        {restoredProgress ? (
          <div
            role="status"
            className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-ok/25 bg-ok-soft px-3 py-2 text-[12px] font-bold text-ink/75 md:px-4 md:text-[13px]"
          >
            <span>{copy.resumed}</span>
            <button
              type="button"
              onClick={startOver}
              className="rounded-lg px-2 py-1 text-ink underline-offset-2 hover:underline"
            >
              {copy.startOver}
            </button>
          </div>
        ) : null}
        {progressStorageError ? (
          <p
            role="alert"
            className="mb-2 shrink-0 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-800 md:px-4 md:text-[13px]"
          >
            {copy.storageIssue}
          </p>
        ) : null}

        {isPracticePreview ? (
          <div className="mb-2 shrink-0 rounded-xl border border-star/35 bg-warn-soft px-3 py-2 text-[12px] font-bold text-ink/70 md:px-4 md:text-[13px]">
            {isStaffRole(currentUser?.role)
              ? "Chế độ xem thử dành cho giáo viên/quản trị. Lượt làm bài sẽ không được lưu vào kết quả học sinh."
              : `Chế độ làm thử đề Lớp ${quiz.grade}. Lượt làm bài sẽ không được lưu vào kết quả học tập.`}
          </div>
        ) : null}

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-card border border-ink/8 bg-white px-3.5 pt-3 pb-2 shadow-raised md:px-6 md:pt-4">
          <div className="mb-2 flex shrink-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-extrabold text-ink/70">
              <EmojiMedallion emoji={subject.emoji} tint={subject.tint} size="sm" />
              {copy.subject} · {isEnglishQuiz ? "Grade" : "Lớp"} {quiz.grade}
            </span>
            <button
              type="button"
              onClick={() => speak(question.prompt)}
              disabled={!settings.quizPlayer.enableTts}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink/12 bg-sheet px-3 text-[12.5px] font-extrabold transition-[transform,background] hover:-translate-y-px hover:bg-white disabled:opacity-45 md:ml-auto md:px-4 md:text-[14px]"
            >
              <Volume2 size={18} strokeWidth={2.25} aria-hidden />
              {copy.listenQuestion}
            </button>
          </div>

          <h1 className="mb-1 shrink-0 max-w-[780px] text-[clamp(1.125rem,3.4dvh,1.8125rem)] leading-[1.2] font-extrabold">
            {question.prompt}
          </h1>

          {question.imageUrl || question.stage ? (
            <div
              className="relative mt-2 flex min-h-[88px] max-h-[34dvh] flex-1 items-center justify-center gap-3 overflow-hidden rounded-control border border-ink/8 bg-sheet px-2 py-2 text-[24px] leading-none md:text-[32px]"
            >
              {question.imageUrl && failedImageQuestionId !== questionKey ? (
                <Image
                  src={question.imageUrl}
                  alt={question.prompt}
                  fill
                  sizes="(min-width: 768px) 820px, 100vw"
                  unoptimized
                  className="object-contain p-1.5 md:p-2"
                  onError={() => setFailedImageQuestionId(questionKey ?? null)}
                />
              ) : (
                question.stage ||
                (isEnglishQuiz
                  ? "Image unavailable"
                  : "Ảnh minh hoạ không tải được")
              )}
            </div>
          ) : null}

          {question.type === "multiple_choice" ? (
            <div
              className="mt-3 grid shrink-0 grid-cols-1 gap-2 md:grid-cols-2 md:gap-3"
              role="radiogroup"
              aria-label={copy.chooseAnswer}
            >
              {displayedOptions.map((option, i) => {
                const selected = draft === option.id;
                const showWrongPick =
                  phase === "wrong" && selected && !isCorrect(question, option.id);
                const showRightPick =
                  (phase === "correct" || revealed) &&
                  option.id === question.correctOptionId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      if (phase !== "answering") return;
                      setDraft(option.id);
                    }}
                    className={`flex h-[clamp(3.5rem,9dvh,5rem)] items-center gap-3 rounded-2xl border-[1.8px] bg-white px-3 text-left text-[18px] font-extrabold transition-[transform,box-shadow,border-color] md:px-4 md:text-[22px] ${
                      showRightPick
                        ? "border-ok shadow-[inset_0_0_0_3px_rgba(20,170,153,0.16),0_3px_0_var(--color-ok)]"
                        : showWrongPick
                          ? "border-err shadow-[inset_0_0_0_3px_rgba(234,52,73,0.12),0_3px_0_var(--color-err)]"
                          : selected
                            ? "border-[2.5px] border-ink shadow-[inset_0_0_0_3px_rgba(59,130,246,0.16),0_4px_0_var(--color-ink)]"
                            : "border-ink/12 shadow-[0_3px_0_rgba(1,22,39,0.07)] hover:-translate-y-px hover:border-ink/28"
                    }`}
                  >
                    <span
                      className={`grid size-[30px] shrink-0 place-items-center rounded-[9px] border-[1.8px] text-[15px] font-bold transition-colors ${
                        selected || showRightPick
                          ? "border-ink bg-ink text-[#FDFFFC]"
                          : "border-ink/12 text-ink/70"
                      }`}
                      aria-hidden
                    >
                      {OPTION_LETTERS[i]}
                    </span>
                    <span className="flex-1">{option.label}</span>
                    {showRightPick ? (
                      <Check size={20} strokeWidth={3} className="text-ok" aria-hidden />
                    ) : null}
                    {showWrongPick ? (
                      <X size={20} strokeWidth={3} className="text-err" aria-hidden />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          {question.type === "multiple_select" ? (
            <fieldset className="mt-3 grid shrink-0 grid-cols-1 gap-2 md:grid-cols-2 md:gap-3">
              <legend className="sr-only">{copy.chooseMultipleAnswers}</legend>
              {displayedOptions.map((option, i) => {
                const selected = selectedMultipleOptionIds.has(option.id);
                const correct = question.correctOptionIds.includes(option.id);
                const showWrongPick =
                  phase === "wrong" && selected && !correct;
                const showRightPick =
                  (phase === "correct" || revealed) && correct;
                return (
                  <label key={option.id} className="block cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={phase !== "answering"}
                      onChange={() => {
                        const nextSelectedIds = new Set(
                          parseMultipleSelectAnswer(draft),
                        );
                        if (nextSelectedIds.has(option.id)) {
                          nextSelectedIds.delete(option.id);
                        } else {
                          nextSelectedIds.add(option.id);
                        }
                        setDraft(
                          JSON.stringify(
                            question.options
                              .filter((item) => nextSelectedIds.has(item.id))
                              .map((item) => item.id),
                          ),
                        );
                      }}
                      className="peer sr-only"
                    />
                    <span
                      className={`flex min-h-[3.5rem] items-center gap-3 rounded-2xl border-[1.8px] bg-white px-3 text-left text-[18px] font-extrabold transition-[box-shadow,border-color] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink md:min-h-[5rem] md:px-4 md:text-[22px] ${
                        showRightPick
                          ? "border-ok shadow-[inset_0_0_0_3px_rgba(20,170,153,0.16),0_3px_0_var(--color-ok)]"
                          : showWrongPick
                            ? "border-err shadow-[inset_0_0_0_3px_rgba(234,52,73,0.12),0_3px_0_var(--color-err)]"
                            : selected
                              ? "border-[2.5px] border-ink shadow-[inset_0_0_0_3px_rgba(59,130,246,0.16),0_4px_0_var(--color-ink)]"
                              : "border-ink/12 shadow-[0_3px_0_rgba(1,22,39,0.07)] hover:border-ink/28"
                      }`}
                    >
                      <span
                        className={`grid size-[30px] shrink-0 place-items-center rounded-[9px] border-[1.8px] text-[15px] font-bold transition-colors ${
                          selected || showRightPick
                            ? "border-ink bg-ink text-[#FDFFFC]"
                            : "border-ink/12 text-ink/70"
                        }`}
                        aria-hidden
                      >
                        {OPTION_LETTERS[i]}
                      </span>
                      <span className="flex-1">{option.label}</span>
                      {showRightPick ? (
                        <Check
                          size={20}
                          strokeWidth={3}
                          className="text-ok"
                          aria-hidden
                        />
                      ) : null}
                      {showWrongPick ? (
                        <X
                          size={20}
                          strokeWidth={3}
                          className="text-err"
                          aria-hidden
                        />
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : null}

          {question.type === "true_false" ? (
            <div
              className="mt-3 grid shrink-0 grid-cols-2 gap-2 md:gap-3"
              role="radiogroup"
              aria-label={copy.chooseTrueFalse}
            >
              {[
                { value: true, emoji: "✅", label: copy.true },
                { value: false, emoji: "❌", label: copy.false },
              ].map((option) => {
                const selected = draft === option.value;
                const showRightPick =
                  (phase === "correct" || revealed) &&
                  option.value === question.correct;
                const showWrongPick =
                  phase === "wrong" && selected && option.value !== question.correct;
                return (
                  <button
                    key={option.label}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      if (phase !== "answering") return;
                      setDraft(option.value);
                    }}
                    className={`relative flex h-[clamp(4rem,11dvh,6.5rem)] items-center justify-center gap-2 rounded-[18px] border-2 bg-white text-[20px] font-black transition-[transform,box-shadow,border-color] md:text-[27px] ${
                      showRightPick
                        ? "border-ok shadow-[inset_0_0_0_4px_rgba(20,170,153,0.16),0_4px_0_var(--color-ok)]"
                        : showWrongPick
                          ? "border-err shadow-[inset_0_0_0_4px_rgba(234,52,73,0.12),0_4px_0_var(--color-err)]"
                          : selected
                            ? "border-[3px] border-ink shadow-[inset_0_0_0_4px_rgba(59,130,246,0.16),0_4px_0_var(--color-ink)]"
                            : "border-ink/12 shadow-[0_4px_0_rgba(1,22,39,0.09)] hover:-translate-y-px hover:border-ink/28"
                    }`}
                  >
                    <span className="text-[30px] leading-none md:text-[34px]" aria-hidden>
                      {option.emoji}
                    </span>
                    {option.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          {question.type === "fill_blank" ? (
            <div className="mt-3 shrink-0">
              <div className="flex flex-col items-center gap-1.5 rounded-control border border-ink/8 bg-sheet px-3 py-2">
                <span className="text-[12.5px] font-extrabold text-ink/55">
                  {copy.answer}
                </span>
                <span
                  className={`num grid min-w-[88px] place-items-center rounded-control border-[2.5px] bg-white px-4 text-[30px] leading-none font-bold transition-colors md:h-[60px] md:text-[36px] ${
                    phase === "wrong"
                      ? "h-[48px] border-err shadow-[inset_0_0_0_3px_rgba(234,52,73,0.1)]"
                      : phase === "correct"
                        ? "h-[48px] border-ok"
                        : "h-[48px] border-dashed border-toan/60"
                  }`}
                >
                  {draft === null || draft === "" ? (
                    <span className="text-ink/25">?</span>
                  ) : (
                    String(draft)
                  )}
                </span>
              </div>

              {question.wordBank?.length ? (
                <div
                  className="mx-auto mt-2.5 grid w-full max-w-[560px] grid-cols-2 gap-2 md:grid-cols-4"
                  role="radiogroup"
                  aria-label={isEnglishQuiz ? "Choose a word" : "Chọn một từ"}
                >
                  {question.wordBank.map((word) => {
                    const selected = draft === word;
                    const showRightPick =
                      (phase === "correct" || revealed) &&
                      word.trim().toLowerCase() ===
                        question.correctAnswer.trim().toLowerCase();
                    const showWrongPick =
                      phase === "wrong" && selected && !showRightPick;
                    return (
                      <button
                        key={word}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={phase !== "answering"}
                        onClick={() => setDraft(word)}
                        className={`min-h-[48px] rounded-control border-2 bg-white px-3 py-1.5 text-[15px] font-extrabold transition-colors md:text-[18px] ${
                          showRightPick
                            ? "border-ok bg-ok-soft"
                            : showWrongPick
                              ? "border-err bg-[#fdeeef]"
                              : selected
                                ? "border-ink bg-ink text-white"
                                : "border-ink/12 hover:border-ink/28"
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mx-auto mt-2 grid w-full max-w-[260px] grid-cols-3 gap-1.5 md:mt-3">
                  {question.keypad === "number"
                    ? ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
                      <KeypadKey
                        key={k}
                        onClick={() =>
                          setDraft((prev) => `${prev ?? ""}${k}`.slice(0, 4))
                        }
                        disabled={phase !== "answering"}
                      >
                        {k}
                      </KeypadKey>
                    ))
                    : letterKeys.map((k) => (
                      <KeypadKey
                        key={k}
                        onClick={() =>
                          setDraft((prev) =>
                            `${prev ?? ""}${k}`.slice(
                              0,
                              question.correctAnswer.length,
                            ),
                          )
                        }
                        disabled={phase !== "answering"}
                      >
                        {k}
                      </KeypadKey>
                    ))}
                  <KeypadKey
                    aria-label={copy.deleteCharacter}
                    onClick={() =>
                      setDraft((prev) => (prev ? String(prev).slice(0, -1) : ""))
                    }
                    disabled={phase !== "answering"}
                  >
                    <Delete size={22} strokeWidth={2.25} className="text-ink/70" />
                  </KeypadKey>
                  {question.keypad === "number" ? (
                    <KeypadKey
                      onClick={() =>
                        setDraft((prev) => `${prev ?? ""}0`.slice(0, 4))
                      }
                      disabled={phase !== "answering"}
                    >
                      0
                    </KeypadKey>
                  ) : (
                    <span aria-hidden />
                  )}
                  <KeypadKey
                    aria-label={copy.clearAnswer}
                    onClick={() => setDraft("")}
                    disabled={phase !== "answering"}
                  >
                    <RotateCcw size={20} strokeWidth={2.25} className="text-ink/70" />
                  </KeypadKey>
                  <KeypadKey
                    className="col-span-3 text-[16px] font-extrabold md:text-[18px]"
                    aria-label={copy.spaceKey}
                    onClick={() =>
                      setDraft((prev) => {
                        const answer = String(prev ?? "");
                        if (!answer || answer.endsWith(" ")) return answer;
                        const maxLength =
                          question.keypad === "number"
                            ? 4
                            : question.correctAnswer.length;
                        return `${answer} `.slice(0, maxLength);
                      })
                    }
                    disabled={phase !== "answering"}
                  >
                    {copy.spaceKey}
                  </KeypadKey>
                </div>
              )}
            </div>
          ) : null}

          {question.type === "matching" ? (
            <section className="mt-3 shrink-0 rounded-control border border-ink/8 bg-sheet p-2.5 md:p-3">
              <p className="mb-2 text-center text-[12px] font-extrabold text-ink/60">
                {copy.matchInstruction}
              </p>
              <div
                ref={matchingContainerRef}
                className="relative grid grid-cols-2 gap-2 md:gap-4"
              >
                <svg
                  className="pointer-events-none absolute inset-0 z-0 size-full"
                  viewBox={`0 0 ${matchingContainerRef.current?.clientWidth ?? 0} ${matchingContainerRef.current?.clientHeight ?? 0}`}
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  {matchingLines.map((line) => (
                    <line
                      key={`${line.left}:${line.right}`}
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke="var(--color-ok)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  ))}
                </svg>
                <div className="space-y-1.5">
                  <p className="px-1 text-[12px] font-extrabold text-ink/50">
                    {copy.item}
                  </p>
                  {question.pairs.map((pair) => {
                    const matched = matchingSelection[pair.left] === pair.right;
                    const isWrong = matchingWrong?.left === pair.left;
                    return (
                      <button
                        key={pair.left}
                        ref={(node) => {
                          if (node) matchingLeftRefs.current.set(pair.left, node);
                          else matchingLeftRefs.current.delete(pair.left);
                        }}
                        type="button"
                        aria-pressed={selectedMatchingLeft === pair.left}
                        disabled={phase !== "answering" || matched}
                        onClick={() => {
                          if (matchingWrongTimeoutRef.current !== null) {
                            window.clearTimeout(matchingWrongTimeoutRef.current);
                            matchingWrongTimeoutRef.current = null;
                          }
                          setMatchingWrong(null);
                          setSelectedMatchingLeft(pair.left);
                        }}
                        className={`relative z-10 flex min-h-[clamp(2.5rem,7dvh,3.5rem)] w-full items-center justify-between gap-2 rounded-xl border-2 bg-white px-2 text-left text-[13px] font-extrabold transition-colors md:px-3 md:text-[16px] ${
                          matched
                            ? "border-ok bg-ok-soft text-ink"
                            : isWrong
                              ? "animate-shake border-err bg-white"
                              : selectedMatchingLeft === pair.left
                                ? "border-ink"
                                : "border-ink/12"
                        }`}
                      >
                        <span className="truncate">{pair.left}</span>
                        <span
                          className={`size-3 shrink-0 rounded-full border-2 ${
                            matched
                              ? "border-ok bg-ok"
                              : isWrong
                                ? "border-err bg-err"
                                : selectedMatchingLeft === pair.left
                                  ? "border-ink"
                                  : "border-ink/35 bg-white"
                          }`}
                          aria-hidden
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <p className="px-1 text-[12px] font-extrabold text-ink/50">
                    {copy.owner}
                  </p>
                  {matchingRightOptions.map((right) => {
                    const assignedLeft = Object.entries(matchingSelection).find(
                      ([, selectedRight]) => selectedRight === right,
                    )?.[0];
                    const isMatched =
                      assignedLeft !== undefined &&
                      question.pairs.some(
                        (pair) =>
                          pair.left === assignedLeft && pair.right === right,
                      );
                    const isWrong = matchingWrong?.right === right;
                    return (
                      <button
                        key={right}
                        ref={(node) => {
                          if (node) matchingRightRefs.current.set(right, node);
                          else matchingRightRefs.current.delete(right);
                        }}
                        type="button"
                        aria-pressed={isMatched}
                        disabled={
                          phase !== "answering" ||
                          isMatched ||
                          !selectedMatchingLeft
                        }
                        onClick={() => {
                          const left = selectedMatchingLeft;
                          if (!left) return;
                          const pair = question.pairs.find(
                            (item) => item.left === left,
                          );
                          if (!pair) return;

                          if (pair.right !== right) {
                            if (matchingWrongTimeoutRef.current !== null) {
                              window.clearTimeout(matchingWrongTimeoutRef.current);
                            }
                            setMatchingWrong({ left, right });
                            setSelectedMatchingLeft(null);
                            matchingWrongTimeoutRef.current =
                              window.setTimeout(() => {
                                setMatchingWrong(null);
                                matchingWrongTimeoutRef.current = null;
                              }, 650);
                            return;
                          }

                          if (matchingWrongTimeoutRef.current !== null) {
                            window.clearTimeout(matchingWrongTimeoutRef.current);
                            matchingWrongTimeoutRef.current = null;
                          }
                          setMatchingWrong(null);
                          const nextMatches = {
                            ...matchingSelection,
                            [left]: right,
                          };
                          const answer = JSON.stringify(nextMatches);
                          setDraft(answer);
                          setSelectedMatchingLeft(null);

                          if (
                            question.pairs.every(
                              (item) => nextMatches[item.left] === item.right,
                            )
                          ) {
                            if (questionKey) {
                              resultsRef.current[questionKey] = true;
                              answersRef.current[questionKey] = answer;
                            }
                            setPhase("correct");
                          }
                        }}
                        className={`relative z-10 flex min-h-[clamp(2.5rem,7dvh,3.5rem)] w-full items-center justify-between gap-2 rounded-xl border-2 bg-white px-2 text-left text-[13px] font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-100 md:px-3 md:text-[16px] ${
                          isMatched
                            ? "border-ok bg-ok-soft text-ink"
                            : isWrong
                              ? "animate-shake border-err bg-white"
                              : "border-ink/12"
                        }`}
                      >
                        <span
                          className={`size-3 shrink-0 rounded-full border-2 ${
                            isMatched
                              ? "border-ok bg-ok"
                              : isWrong
                                ? "border-err bg-err"
                                : "border-ink/35 bg-white"
                          }`}
                          aria-hidden
                        />
                        <span className="truncate">{right}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {question.pairs.some(
                (pair) =>
                  matchingSelection[pair.left] === pair.right && pair.sentence,
              ) ? (
                <div className="mt-2 space-y-1 border-t border-ink/8 pt-2">
                  {question.pairs.map((pair) =>
                    matchingSelection[pair.left] === pair.right &&
                    pair.sentence ? (
                      <p
                        key={pair.left}
                        className="text-center text-[13px] font-bold text-ok"
                      >
                        {pair.sentence}
                      </p>
                    ) : null,
                  )}
                </div>
              ) : null}
            </section>
          ) : null}

          {phase === "answering" ? (
            <>
              {hintOpen && question.hint && settings.quizPlayer.allowHint ? (
                <div className="mt-2 flex items-start gap-3 rounded-control border border-star/35 bg-warn-soft px-3 py-2">
                  <CircleHelp
                    size={19}
                    strokeWidth={2.25}
                    className="mt-0.5 shrink-0 text-ink/60"
                    aria-hidden
                  />
                  <p className="flex-1 text-[14px] leading-relaxed font-semibold text-ink/75">
                    {copy.hint}: {question.hint}
                  </p>
                  <button
                    type="button"
                    onClick={() => speak(question.hint ?? "")}
                    aria-label={copy.readHint}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-ink/55 transition-colors hover:bg-ink/6 hover:text-ink"
                  >
                    <Volume2 size={17} strokeWidth={2.25} aria-hidden />
                  </button>
                </div>
              ) : null}

              <div className="mt-2 mb-2 flex flex-col-reverse items-stretch gap-2 md:mt-2 md:flex-row md:items-center md:gap-3">
                {settings.quizPlayer.allowHint && question.hint ? (
                  <button
                    type="button"
                    onClick={() => setHintOpen((open) => !open)}
                    aria-expanded={hintOpen}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3.5 text-[14px] font-extrabold whitespace-nowrap text-ink/70 transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    <CircleHelp size={18} strokeWidth={2.25} aria-hidden />
                    {hintOpen ? copy.hideHint : copy.showHint}
                  </button>
                ) : null}
                {question.type === "matching" ? (
                  <span className="text-center text-[13px] font-bold text-ink/50 md:ml-auto">
                    {copy.matchAll}
                  </span>
                ) : (
                  <Button
                    onClick={check}
                    disabled={!canCheck}
                    size="md"
                    className="w-full md:ml-auto md:h-14 md:w-auto md:px-7"
                  >
                    {copy.check}
                    <ArrowRight size={18} strokeWidth={2.75} aria-hidden />
                  </Button>
                )}
              </div>
            </>
          ) : null}

          {phase === "correct" ? (
            <section className="relative mt-2 -mx-3.5 mb-0 shrink-0 rounded-t-[24px] border-t border-ok/25 bg-ok-soft px-3.5 pt-3 pb-3 md:-mx-6 md:px-6">
              <span className="absolute inset-y-0 left-0 w-1.5 bg-ok" aria-hidden />
              <div className="flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ok text-white shadow-[0_2px_0_#0b7f72]">
                  <Check size={22} strokeWidth={3} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[19px] font-black md:text-[21px]">
                    {copy.correct}
                  </h2>
                  <p className="mt-1.5 max-w-[620px] text-[14px] leading-relaxed font-semibold text-ink/74 md:text-[14.5px]">
                    {question.explanation}
                  </p>
                  <div className="mt-2.5 flex flex-col gap-2 md:flex-row md:items-center">
                    <Button
                      onClick={next}
                      size="md"
                      className="md:h-[52px]"
                      disabled={isSubmittingResult}
                    >
                      {isSubmittingResult ? (
                        <LoaderCircle
                          size={18}
                          strokeWidth={2.5}
                          className="animate-spin"
                          aria-hidden
                        />
                      ) : isLast ? (
                        <Trophy size={18} strokeWidth={2.5} aria-hidden />
                      ) : (
                        <ArrowRight size={18} strokeWidth={2.75} aria-hidden />
                      )}
                      {isSubmittingResult
                        ? copy.updatingResult
                        : isLast
                          ? copy.seeResults
                          : copy.nextQuestion}
                    </Button>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Button
                        variant="ghost"
                        size="md"
                        onClick={() =>
                          isEnglishQuiz
                            ? speak(correctLabel(question), "en-US")
                            : speak(question.explanation, subject.speechLang)
                        }
                        className="bg-white md:h-[52px]"
                      >
                        <Volume2 size={17} strokeWidth={2.25} aria-hidden />
                        {isEnglishQuiz ? copy.hearAnswer : "Nghe đọc lời giải"}
                      </Button>
                      {!isEnglishQuiz ? (
                        <p className="inline-flex max-w-[280px] items-center gap-2 rounded-xl border border-ink/10 bg-white/85 px-3 py-2 text-[13px] leading-snug font-bold text-ink/75">
                          <CircleAlert
                            size={15}
                            strokeWidth={2.5}
                            className="shrink-0"
                            aria-hidden
                          />
                          Cần cài giọng đọc tiếng Việt (vi-VN) trên thiết bị để nghe.
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {phase === "wrong" ? (
            <section className="relative mt-2 -mx-3.5 mb-0 shrink-0 animate-shake rounded-t-[24px] border-t border-star/35 bg-warn-soft px-3.5 pt-3 pb-3 md:-mx-6 md:px-6">
              <span className="absolute inset-y-0 left-0 w-1.5 bg-star" aria-hidden />
              <div className="flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-star text-ink">
                  <CircleAlert size={22} strokeWidth={2.5} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[19px] font-black md:text-[21px]">
                    {retried ? copy.wrongAgain : copy.wrong}
                  </h2>
                  {revealed ? (
                    <p className="mt-1.5 text-[14px] leading-relaxed font-semibold text-ink/74 md:text-[14.5px]">
                      {copy.correctAnswer}{" "}
                      <strong className="font-black">{correctLabel(question)}</strong>.{" "}
                      {question.explanation}
                    </p>
                  ) : question.hint && settings.quizPlayer.allowHint ? (
                    <p className="mt-1.5 text-[14px] leading-relaxed font-semibold text-ink/74 md:text-[14.5px]">
                      {copy.hint}: {question.hint}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[14px] leading-relaxed font-semibold text-ink/74 md:text-[14.5px]">
                      {copy.fallbackHint}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-col gap-2 md:flex-row md:items-center">
                    {revealed ? (
                      <Button
                        onClick={next}
                        size="md"
                        className="md:h-[52px]"
                        disabled={isSubmittingResult}
                      >
                        {isSubmittingResult ? (
                          <LoaderCircle
                            size={18}
                            strokeWidth={2.5}
                            className="animate-spin"
                            aria-hidden
                          />
                        ) : (
                          <ArrowRight
                            size={18}
                            strokeWidth={2.75}
                            aria-hidden
                          />
                        )}
                        {isSubmittingResult
                          ? copy.updatingResult
                          : isLast
                            ? copy.seeResults
                            : copy.nextQuestion}
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="md"
                          className="md:h-[52px]"
                          onClick={() => {
                            setDraft(null);
                            setPhase("answering");
                            setRetried(true);
                          }}
                        >
                          {copy.tryAgain}
                          <RotateCcw size={17} strokeWidth={2.5} aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="md"
                          className="bg-white md:h-[52px]"
                          onClick={() => setRevealed(true)}
                        >
                          {copy.seeAnswer}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>
          ) : null}
        </main>
      </div>

      {exitOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/45 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-title"
            className="w-full max-w-[420px] rounded-card border border-ink/8 bg-white p-6 shadow-raised"
          >
            <h2 id="exit-title" className="text-[22px] font-black">
              {copy.exitTitle}
            </h2>
            <p className="mt-2 text-[14.5px] font-semibold text-ink/65">
              {progressStorageError ? copy.storageIssue : copy.exitMessage}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <Button onClick={() => setExitOpen(false)} fullWidth>
                {copy.stay}
              </Button>
              <Button
                variant="ghost"
                fullWidth
                onClick={() => router.push(`/subjects/${quiz.subject}`)}
              >
                {copy.leave}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function KeypadKey({
  children,
  onClick,
  disabled,
  className = "",
  ...rest
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
} & React.AriaAttributes) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`grid h-[clamp(2.5rem,7dvh,3.75rem)] place-items-center rounded-control border-[1.6px] border-ink/12 bg-white text-[22px] font-semibold shadow-[0_3px_0_rgba(1,22,39,0.09)] transition-[transform,border-color] hover:-translate-y-px hover:border-ink/26 active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-50 md:text-[26px] ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export default function QuizPage() {
  return (
    <RequireUser role="student" allowStaff>
      <Suspense
        fallback={<div className="min-h-screen bg-page" aria-busy="true" />}
      >
        <QuizContent />
      </Suspense>
    </RequireUser>
  );
}
