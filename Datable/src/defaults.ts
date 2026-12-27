import type { AppSettings } from "./types";

const DEFAULT_GRADE_SUBJECTS = Object.fromEntries(
  Array.from({ length: 12 }, (_, index) => [
    index + 1,
    {
      toan: true,
      "tieng-viet": true,
      "van-hoc": index + 1 >= 6,
      "tieng-anh": true,
      "am-nhac": true,
      "my-thuat": true,
      "dao-duc": index + 1 <= 5,
      gdcd: index + 1 >= 6,
      "ai-digital": true,
      "lich-su": index + 1 >= 3,
      "dia-li": index + 1 >= 3,
      "vat-li": index + 1 >= 6,
      "hoa-hoc": index + 1 >= 6,
      "sinh-hoc": index + 1 >= 6,
      "cong-nghe": index + 1 >= 3,
      "ky-thuat": index + 1 >= 4,
      "giao-duc-the-chat": true,
      "hoat-dong-trai-nghiem": true,
      "kien-thuc-chung": true,
    },
  ]),
) as AppSettings["gradeSubjects"];

export const DEFAULT_SETTINGS: AppSettings = {
  enabledGrades: [1],
  grade1Subjects: DEFAULT_GRADE_SUBJECTS[1],
  gradeSubjects: DEFAULT_GRADE_SUBJECTS,
  quizPlayer: {
    showTimer: false,
    allowHint: true,
    enableTts: true,
    minPasswordLength: 4,
  },
};

export const AVATAR_OPTIONS = ["🦁", "🐰", "🐼", "🦊", "🐯", "🐸"];
