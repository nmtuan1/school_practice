"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEFAULT_SETTINGS } from "@/data/seed";
import { accuracyOf, starsForAccuracy } from "./scoring";
import type {
  AcademicYear,
  AppSettings,
  ClassSection,
  Question,
  Quiz,
  QuizAttempt,
  QuizReminder,
  StudentEnrollment,
  SubjectId,
  TeacherCommentMessage,
  User,
} from "./types";

interface PersistedState {
  currentUserId: string | null;
  users: User[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  settings: AppSettings;
  teacherComments: TeacherCommentMessage[];
  quizReminders: QuizReminder[];
  academicYears: AcademicYear[];
  classSections: ClassSection[];
  enrollments: StudentEnrollment[];
  historyQuizzes: Quiz[];
  currentAcademicYearId: string | null;
  currentClassSectionId: string | null;
  selectedAcademicYearId: string | null;
  selectedClassSectionId: string | null;
  staffSelectedGrade: number;
}

const initialState: PersistedState = {
  currentUserId: null,
  users: [],
  quizzes: [],
  attempts: [],
  settings: DEFAULT_SETTINGS,
  teacherComments: [],
  quizReminders: [],
  academicYears: [],
  classSections: [],
  enrollments: [],
  historyQuizzes: [],
  currentAcademicYearId: null,
  currentClassSectionId: null,
  selectedAcademicYearId: null,
  selectedClassSectionId: null,
  staffSelectedGrade: 1,
};

interface BootstrapResponse
  extends Omit<
    PersistedState,
    | "teacherComments"
    | "currentAcademicYearId"
    | "currentClassSectionId"
    | "selectedAcademicYearId"
    | "selectedClassSectionId"
    | "staffSelectedGrade"
    | "academicYears"
    | "classSections"
    | "enrollments"
    | "historyQuizzes"
  > {
  currentUser: User;
  teacherComments?: TeacherCommentMessage[];
  currentAcademicYearId?: string | null;
  currentClassSectionId?: string | null;
  academicYears?: AcademicYear[];
  classSections?: ClassSection[];
  enrollments?: StudentEnrollment[];
  historyQuizzes?: Quiz[];
}

function mergeRecordedAttempts(
  previous: PersistedState,
  recordedAttempts: QuizAttempt[],
): PersistedState {
  const quizIds = new Set(recordedAttempts.map((attempt) => attempt.quizId));
  const starsByUser = new Map<string, number>();
  for (const attempt of recordedAttempts) {
    starsByUser.set(
      attempt.userId,
      (starsByUser.get(attempt.userId) ?? 0) + attempt.starsEarned,
    );
  }

  return {
    ...previous,
    attempts: [...recordedAttempts, ...previous.attempts],
    quizReminders: previous.quizReminders.filter(
      (reminder) => !quizIds.has(reminder.quizId),
    ),
    users: previous.users.map((user) => {
      const earnedStars = starsByUser.get(user.id) ?? 0;
      return earnedStars > 0
        ? { ...user, totalStars: user.totalStars + earnedStars }
        : user;
    }),
  };
}

async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok) {
    throw new Error(payload?.error ?? "Không thể kết nối máy chủ.");
  }
  if (!payload) throw new Error("Máy chủ trả về dữ liệu không hợp lệ.");
  return payload;
}

export interface NewQuizInput {
  grade: number;
  subject: SubjectId;
  topic: string;
  title: string;
  description?: string;
  questions: Question[];
}

export type UpdateQuizInput = Pick<
  Quiz,
  "title" | "topic" | "description" | "questions"
>;

export interface NewStudentInput {
  fullName: string;
  username: string;
  className: string;
  grade: number;
  avatarIcon: string;
  academicYearId: string;
}

type QuizAttemptDraft = Omit<
  QuizAttempt,
  | "id"
  | "completedAt"
  | "score"
  | "totalQuestions"
  | "accuracyPct"
  | "starsEarned"
  | "wrongQuestionIds"
> & { questionIds: string[]; submissionId: string };

interface AppContextValue extends PersistedState {
  hydrated: boolean;
  backendError: string | null;
  currentUser: User | null;
  login: (
    username: string,
    password: string,
    remember: boolean,
  ) => Promise<
    | {
        ok: true;
        role: User["role"];
        mustChangePassword: boolean;
      }
    | { ok: false; error: string }
  >;
  logout: () => Promise<void>;
  updateAvatar: (icon: string) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<string | null>;
  addQuiz: (input: NewQuizInput) => Promise<Quiz>;
  updateQuiz: (quizId: string, input: UpdateQuizInput) => Promise<Quiz>;
  deleteQuiz: (quizId: string) => Promise<void>;
  recordAttempt: (attempt: QuizAttemptDraft) => Promise<QuizAttempt>;
  recordAttempts: (attempts: QuizAttemptDraft[]) => Promise<QuizAttempt[]>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  addStudent: (
    input: NewStudentInput,
  ) => Promise<{ error: string | null; temporaryPassword?: string }>;
  resetStudentPassword: (userId: string) => Promise<string>;
  replyToTeacherComment: (
    attemptId: string | null,
    message: string,
  ) => Promise<TeacherCommentMessage>;
  dismissQuizReminder: (reminderId: string) => Promise<void>;
  selectAcademicContext: (
    academicYearId: string | null,
    classSectionId: string | null,
  ) => void;
  selectStaffGrade: (grade: number) => void;
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyBootstrap(data: BootstrapResponse): PersistedState {
  const academicYears = data.academicYears ?? [];
  const classSections = data.classSections ?? [];
  const currentAcademicYearId =
    data.currentAcademicYearId ??
    academicYears.find((year) => year.isCurrent)?.id ??
    null;
  const currentClassSectionId =
    data.currentClassSectionId ??
    classSections.find(
      (section) => section.academicYearId === currentAcademicYearId,
    )?.id ??
    null;
  return {
    currentUserId: data.currentUser.id,
    users: data.users,
    quizzes: data.quizzes,
    attempts: data.attempts,
    settings: data.settings,
    teacherComments: data.teacherComments ?? [],
    quizReminders: data.quizReminders ?? [],
    academicYears,
    classSections,
    enrollments: data.enrollments ?? [],
    historyQuizzes: data.historyQuizzes ?? [],
    currentAcademicYearId,
    currentClassSectionId,
    selectedAcademicYearId: currentAcademicYearId,
    selectedClassSectionId: currentClassSectionId,
    staffSelectedGrade:
      data.currentUser.grade ?? 1,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/bootstrap", {
        credentials: "same-origin",
      });
      if (response.status === 401) {
        setState(initialState);
        setBackendError(null);
        return;
      }
      const payload = (await response.json()) as
        | BootstrapResponse
        | { error?: string };
      if (!response.ok) {
        throw new Error(
          "error" in payload
            ? payload.error
            : "Không thể tải dữ liệu từ máy chủ.",
        );

      }
      setState(applyBootstrap(payload as BootstrapResponse));
      setBackendError(null);
    } catch (error) {
      setBackendError(
        error instanceof Error ? error.message : "Không thể kết nối máy chủ.",
      );
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const currentUser = useMemo(
    () => state.users.find((user) => user.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId],
  );

  const selectAcademicContext = useCallback<
    AppContextValue["selectAcademicContext"]
  >((academicYearId, classSectionId) => {
    setState((previous) => ({
      ...previous,
      selectedAcademicYearId: academicYearId,
      selectedClassSectionId: classSectionId,
    }));
  }, []);

  const selectStaffGrade = useCallback<AppContextValue["selectStaffGrade"]>(
    (grade) => {
      if (!Number.isInteger(grade) || grade < 1 || grade > 12) return;
      setState((previous) => ({
        ...previous,
        staffSelectedGrade: grade,
      }));
    },
    [],
  );

  const login = useCallback<AppContextValue["login"]>(
    async (username, password, remember) => {
      try {
        const result = await apiRequest<{ user: User }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ username, password, remember }),
        });
        const response = await fetch("/api/bootstrap", {
          credentials: "same-origin",
        });
        const bootstrap = (await response.json()) as
          | BootstrapResponse
          | { error?: string };
        if (!response.ok || !("currentUser" in bootstrap)) {
          throw new Error(
            "error" in bootstrap
              ? bootstrap.error
              : "Không thể tải dữ liệu tài khoản.",
          );
        }
        setState(applyBootstrap(bootstrap));
        setBackendError(null);
        return {
          ok: true,
          role: result.user.role,
          mustChangePassword: result.user.mustChangePassword,
        };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : "Không thể kết nối máy chủ.",
        };
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    await apiRequest<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    setState(initialState);
  }, []);

  const updateAvatar = useCallback(async (icon: string) => {
    await apiRequest<{ avatarIcon: string }>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify({ avatarIcon: icon }),
    });
    setState((previous) => ({
      ...previous,
      users: previous.users.map((user) =>
        user.id === previous.currentUserId
          ? { ...user, avatarIcon: icon }
          : user,
      ),
    }));
  }, []);

  const changePassword = useCallback<AppContextValue["changePassword"]>(
    async (current, next) => {
      try {
        await apiRequest<{ ok: boolean }>("/api/profile", {
          method: "POST",
          body: JSON.stringify({
            currentPassword: current,
            newPassword: next,
          }),
        });
        setState((previous) => ({
          ...previous,
          users: previous.users.map((user) =>
            user.id === previous.currentUserId
              ? { ...user, mustChangePassword: false }
              : user,
          ),
        }));
        return null;
      } catch (error) {
        return error instanceof Error
          ? error.message
          : "Không thể đổi mật khẩu.";
      }
    },
    [],
  );

  const addQuiz = useCallback<AppContextValue["addQuiz"]>(async (input) => {
    const result = await apiRequest<{ quiz: Quiz }>("/api/admin/quizzes", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setState((previous) => ({
      ...previous,
      quizzes: [...previous.quizzes, result.quiz],
    }));
    return result.quiz;
  }, []);

  const updateQuiz = useCallback<AppContextValue["updateQuiz"]>(
    async (quizId, input) => {
      const result = await apiRequest<{ quiz: Quiz }>(
        `/api/admin/quizzes/${encodeURIComponent(quizId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(input),
        },
      );

      setState((previous) => ({
        ...previous,
        quizzes: previous.quizzes.map((quiz) =>
          quiz.id === quizId ? result.quiz : quiz,
        ),
      }));
      return result.quiz;
    },
    [],
  );

  const deleteQuiz = useCallback<AppContextValue["deleteQuiz"]>(
    async (quizId) => {
      await apiRequest<{ ok: boolean }>(
        `/api/admin/quizzes/${encodeURIComponent(quizId)}`,
        { method: "DELETE" },
      );
      setState((previous) => ({
        ...previous,
        quizzes: previous.quizzes.filter((quiz) => quiz.id !== quizId),
      }));
    },
    [],
  );

  const recordAttempt = useCallback<AppContextValue["recordAttempt"]>(
    async (draft) => {
      const result = await apiRequest<{ attempt: QuizAttempt }>("/api/attempts", {
        method: "POST",
        body: JSON.stringify({
          submissionId: draft.submissionId,
          quizId: draft.quizId,
          questionIds: draft.questionIds,
          answersSnapshot: draft.answersSnapshot ?? {},
          durationSeconds: draft.durationSeconds,
        }),
      });
      setState((previous) =>
        mergeRecordedAttempts(previous, [result.attempt]),
      );
      return result.attempt;
    },
    [],
  );

  const recordAttempts = useCallback<AppContextValue["recordAttempts"]>(
    async (drafts) => {
      const result = await apiRequest<{ attempts: QuizAttempt[] }>(
        "/api/attempts/batch",
        {
          method: "POST",
          body: JSON.stringify({
            attempts: drafts.map(
              ({
                submissionId,
                quizId,
                questionIds,
                answersSnapshot,
                durationSeconds,
              }) => ({
                submissionId,
                quizId,
                questionIds,
                answersSnapshot: answersSnapshot ?? {},
                durationSeconds,
              }),
            ),
          }),
        },
      );
      setState((previous) => mergeRecordedAttempts(previous, result.attempts));
      return result.attempts;
    },
    [],
  );

  const updateSettings = useCallback<AppContextValue["updateSettings"]>(
    async (patch) => {
      const result = await apiRequest<{ settings: AppSettings }>(
        "/api/admin/settings",
        { method: "PATCH", body: JSON.stringify(patch) },
      );
      setState((previous) => ({ ...previous, settings: result.settings }));
    },
    [],
  );

  const addStudent = useCallback<AppContextValue["addStudent"]>(
    async (input) => {
      try {
        const result = await apiRequest<{ temporaryPassword: string }>(
          "/api/admin/students",
          {
          method: "POST",
          body: JSON.stringify(input),
          },
        );
        await refresh();
        return { error: null, temporaryPassword: result.temporaryPassword };
      } catch (error) {
        return {
          error:
            error instanceof Error
              ? error.message
              : "Không thể thêm học sinh.",
        };
      }
    },
    [refresh],
  );

  const resetStudentPassword = useCallback<
    AppContextValue["resetStudentPassword"]
  >(async (userId) => {
    const result = await apiRequest<{ temporaryPassword: string }>(
      `/api/admin/students/${encodeURIComponent(userId)}/password`,
      { method: "POST" },
    );
    setState((previous) => ({
      ...previous,
      users: previous.users.map((user) =>
        user.id === userId ? { ...user, mustChangePassword: true } : user,
      ),
    }));
    return result.temporaryPassword;
  }, []);

  const replyToTeacherComment = useCallback<
    AppContextValue["replyToTeacherComment"]
  >(async (attemptId, message) => {
    const result = await apiRequest<{ message: TeacherCommentMessage }>(
      "/api/student/comments",
      {
        method: "POST",
        body: JSON.stringify({ attemptId, message }),
      },
    );

    setState((previous) => ({
      ...previous,
      teacherComments: [...previous.teacherComments, result.message],
    }));
    return result.message;
  }, []);

  const dismissQuizReminder = useCallback<
    AppContextValue["dismissQuizReminder"]
  >(async (reminderId) => {
    await apiRequest<{ ok: boolean }>("/api/student/quiz-reminders", {
      method: "PATCH",
      body: JSON.stringify({ reminderId }),
    });
    setState((previous) => ({
      ...previous,
      quizReminders: previous.quizReminders.filter(
        (reminder) => reminder.id !== reminderId,
      ),
    }));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      hydrated,
      backendError,
      currentUser,
      login,
      logout,
      updateAvatar,
      changePassword,
      addQuiz,
      updateQuiz,
      deleteQuiz,
      recordAttempt,
      recordAttempts,
      updateSettings,
      addStudent,
      resetStudentPassword,
      replyToTeacherComment,
      dismissQuizReminder,
      selectAcademicContext,
      selectStaffGrade,
      refresh,
    }),
    [
      state,
      hydrated,
      backendError,
      currentUser,
      login,
      logout,
      updateAvatar,
      changePassword,
      addQuiz,
      updateQuiz,
      deleteQuiz,
      recordAttempt,
      recordAttempts,
      updateSettings,
      addStudent,
      resetStudentPassword,
      replyToTeacherComment,
      dismissQuizReminder,
      selectAcademicContext,
      selectStaffGrade,
      refresh,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}

export { accuracyOf, starsForAccuracy };
