/**
 * Types mirror the Supabase PostgreSQL schema in ../DB_schema.sql so the same
 * mock objects can be swapped for real rows without reshaping the UI.
 */

export const SUBJECT_CODES = [
  "toan",
  "tieng-viet",
  "van-hoc",
  "tieng-anh",
  "am-nhac",
  "my-thuat",
  "dao-duc",
  "gdcd",
  "ai-digital",
  "lich-su",
  "dia-li",
  "vat-li",
  "hoa-hoc",
  "sinh-hoc",
  "cong-nghe",
  "ky-thuat",
  "giao-duc-the-chat",
  "hoat-dong-trai-nghiem",
  "kien-thuc-chung",
] as const;
export type SubjectId = (typeof SUBJECT_CODES)[number];

export type QuestionType =
  | "multiple_choice"
  | "multiple_select"
  | "true_false"
  | "fill_blank"
  | "matching";
export type KeypadType = "number" | "letter";
export type SpeechLang = "vi-VN" | "en-US";
export type UserRole = "student" | "admin" | "teacher";

export function isStaffRole(
  role: UserRole | null | undefined,
): role is "admin" | "teacher" {
  return role === "admin" || role === "teacher";
}

interface QuestionBase {
  id: string;
  type: QuestionType;
  prompt: string;
  /** Emoji / visual stage shown above the answers, e.g. "🍎🍎🍎 + 🍎🍎🍎🍎 = ?" */
  stage?: string;
  imageUrl?: string;
  hint?: string;
  explanation: string;
  speechLang?: SpeechLang;
}

export interface MultipleChoiceQuestion extends QuestionBase {
  type: "multiple_choice";
  options: { id: string; label: string }[];
  correctOptionId: string;
}

export interface MultipleSelectQuestion extends QuestionBase {
  type: "multiple_select";
  options: { id: string; label: string }[];
  correctOptionIds: string[];
}

export interface TrueFalseQuestion extends QuestionBase {
  type: "true_false";
  correct: boolean;
}

export interface FillBlankQuestion extends QuestionBase {
  type: "fill_blank";
  correctAnswer: string;
  keypad: KeypadType;
  wordBank?: string[];
}

export interface MatchingPair {
  left: string;
  right: string;
  sentence?: string;
}

export interface MatchingQuestion extends QuestionBase {
  type: "matching";
  pairs: MatchingPair[];
  subType?: string;
}

export type Question =
  | MultipleChoiceQuestion
  | MultipleSelectQuestion
  | TrueFalseQuestion
  | FillBlankQuestion
  | MatchingQuestion;

/** users table */
export interface User {
  id: string;
  username: string;
  fullName: string;
  avatarIcon: string;
  grade: number;
  className: string;
  role: UserRole;
  totalStars: number;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AcademicYear {
  id: string;
  code: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClassSection {
  id: string;
  academicYearId: string;
  grade: number;
  className: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentEnrollment {
  id: string;
  userId: string;
  academicYearId: string;
  classSectionId: string;
  grade: number;
  createdAt: string;
}

export interface QuizAssignment {
  id: string;
  academicYearId: string;
  quizId: string;
  grade: number;
  classSectionId: string | null;
  isPublished: boolean;
  availableFrom: string | null;
  availableUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherCommentMessage {
  id: string;
  studentId: string;
  attemptId: string | null;
  authorRole: UserRole;
  message: string;
  createdAt: string;
}

export interface QuizReminder {
  id: string;
  studentId: string;
  quizId: string;
  message: string;
  createdAt: string;
}

export type QuizTrackingStatus = "not_started" | "in_progress" | "completed";

export interface QuizTrackingStudent {
  studentId: string;
  status: QuizTrackingStatus;
  attemptId?: string;
  startedAt?: string;
  lastSeenAt?: string;
  progressPct?: number;
  completedAt?: string;
  durationSeconds?: number;
  score?: number;
  totalQuestions?: number;
  wrongQuestionIds?: string[];
  answersSnapshot?: Record<string, string>;
  messages?: TeacherCommentMessage[];
}

/** quizzes table */
export interface Quiz {
  id: string;
  bankId?: string;
  version?: number;
  grade: number;
  subject: SubjectId;
  topic: string;
  title: string;
  description?: string;
  questions: Question[];
  questionCount: number;
  sortOrder: number;
  isPublished: boolean;
  createdBy?: string;
  createdAt: string;
}

/** quiz_attempts table */
export interface QuizAttempt {
  id: string;
  userId: string;
  quizId: string;
  grade: number;
  subject: SubjectId;
  score: number;
  totalQuestions: number;
  accuracyPct: number;
  starsEarned: number;
  durationSeconds: number;
  wrongQuestionIds: string[];
  answersSnapshot?: Record<string, string>;
  academicYearId?: string;
  classSectionId?: string;
  enrollmentId?: string;
  completedAt: string;
}

/** user_subject_progress table (derived in the mock layer) */
export interface SubjectProgress {
  userId: string;
  grade: number;
  subject: SubjectId;
  attemptsCount: number;
  completedQuizzesCount: number;
  totalQuizzesCount: number;
  bestAccuracyPct: number;
  starsEarned: number;
  weakQuestionIds: string[];
  lastPracticedAt?: string;
}

/** app_settings table */
export interface QuizPlayerConfig {
  showTimer: boolean;
  allowHint: boolean;
  enableTts: boolean;
  minPasswordLength: number;
}

export interface AppSettings {
  enabledGrades: number[];
  grade1Subjects: Record<SubjectId, boolean>;
  gradeSubjects: Record<number, Record<SubjectId, boolean>>;
  quizPlayer: QuizPlayerConfig;
}

export type AnswerValue = string | boolean;

export interface QuestionResult {
  questionId: string;
  correct: boolean;
  answerLabel: string;
}
