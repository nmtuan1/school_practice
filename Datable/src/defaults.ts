import type { AppSettings } from "./types";

export const DEFAULT_SETTINGS: AppSettings = {
  enabledGrades: [1],
  grade1Subjects: {
    toan: true,
    "tieng-viet": true,
    "tieng-anh": true,
    "ai-digital": true,
  },
  quizPlayer: {
    showTimer: false,
    allowHint: true,
    enableTts: true,
    minPasswordLength: 4,
  },
};

export const AVATAR_OPTIONS = ["🦁", "🐰", "🐼", "🦊", "🐯", "🐸"];
