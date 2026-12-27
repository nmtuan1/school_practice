import {
  Bot,
  BookOpen,
  Calculator,
  FlaskConical,
  Globe2,
  Languages,
  Landmark,
  Atom,
  Lightbulb,
  Dna,
  BookText,
  Palette,
  Wrench,
  Music,
  HeartHandshake,
  Scale,
  Cpu,
  Activity,
  Compass,
  type LucideIcon,
} from "lucide-react";
import { SUBJECT_CODES, type SubjectId, type SpeechLang } from "./types";

export interface SubjectMeta {
  id: SubjectId;
  name: string;
  emoji: string;
  /** Identifier colour used for medallions, progress fill and star tabs. */
  color: string;
  tint: string;
  edge: string;
  speechLang: SpeechLang;
  icon: LucideIcon;
}

export const SUBJECT_META: Record<SubjectId, SubjectMeta> = {
  toan: {
    id: "toan",
    name: "Toán",
    emoji: "🔢",
    color: "var(--color-toan)",
    tint: "#eaf1fe",
    edge: "#2563eb",
    speechLang: "vi-VN",
    icon: Calculator,
  },
  "tieng-viet": {
    id: "tieng-viet",
    name: "Tiếng Việt",
    emoji: "📖",
    color: "var(--color-tiengviet)",
    tint: "#fef0e4",
    edge: "#ea6a0c",
    speechLang: "vi-VN",
    icon: BookOpen,
  },
  "van-hoc": {
    id: "van-hoc",
    name: "Văn học",
    emoji: "📚",
    color: "#be123c",
    tint: "#fff1f2",
    edge: "#be123c",
    speechLang: "vi-VN",
    icon: BookText,
  },
  "tieng-anh": {
    id: "tieng-anh",
    name: "Tiếng Anh",
    emoji: "🔤",
    color: "var(--color-tienganh)",
    tint: "#f1ebfe",
    edge: "#7c3aed",
    speechLang: "en-US",
    icon: Languages,
  },
  "am-nhac": {
    id: "am-nhac",
    name: "Âm nhạc",
    emoji: "🎵",
    color: "#7c3aed",
    tint: "#f5f0ff",
    edge: "#7c3aed",
    speechLang: "vi-VN",
    icon: Music,
  },
  "my-thuat": {
    id: "my-thuat",
    name: "Mỹ thuật",
    emoji: "🎨",
    color: "#c2410c",
    tint: "#fff4e8",
    edge: "#c2410c",
    speechLang: "vi-VN",
    icon: Palette,
  },
  "dao-duc": {
    id: "dao-duc",
    name: "Đạo đức",
    emoji: "💛",
    color: "#a16207",
    tint: "#fef9e8",
    edge: "#a16207",
    speechLang: "vi-VN",
    icon: HeartHandshake,
  },
  gdcd: {
    id: "gdcd",
    name: "Giáo dục công dân",
    emoji: "⚖️",
    color: "#2563eb",
    tint: "#eff6ff",
    edge: "#2563eb",
    speechLang: "vi-VN",
    icon: Scale,
  },
  "ai-digital": {
    id: "ai-digital",
    name: "AI & Digital",
    emoji: "🤖",
    color: "var(--color-aidigital)",
    tint: "#e4f7f0",
    edge: "#059669",
    speechLang: "vi-VN",
    icon: Bot,
  },
  "lich-su": {
    id: "lich-su",
    name: "Lịch sử",
    emoji: "🏛️",
    color: "#d97706",
    tint: "#fff3df",
    edge: "#d97706",
    speechLang: "vi-VN",
    icon: Landmark,
  },
  "dia-li": {
    id: "dia-li",
    name: "Địa lý",
    emoji: "🌏",
    color: "var(--color-ok)",
    tint: "#e5f7ef",
    edge: "#059669",
    speechLang: "vi-VN",
    icon: Globe2,
  },
  "vat-li": {
    id: "vat-li",
    name: "Vật lý",
    emoji: "⚛️",
    color: "#4f46e5",
    tint: "#eef2ff",
    edge: "#4f46e5",
    speechLang: "vi-VN",
    icon: Atom,
  },
  "hoa-hoc": {
    id: "hoa-hoc",
    name: "Hóa học",
    emoji: "⚗️",
    color: "var(--color-err)",
    tint: "#fdeeee",
    edge: "#dc2626",
    speechLang: "vi-VN",
    icon: FlaskConical,
  },
  "sinh-hoc": {
    id: "sinh-hoc",
    name: "Sinh học",
    emoji: "🧬",
    color: "#15803d",
    tint: "#effaf1",
    edge: "#15803d",
    speechLang: "vi-VN",
    icon: Dna,
  },
  "cong-nghe": {
    id: "cong-nghe",
    name: "Công nghệ",
    emoji: "💻",
    color: "#0369a1",
    tint: "#eff8ff",
    edge: "#0369a1",
    speechLang: "vi-VN",
    icon: Cpu,
  },
  "ky-thuat": {
    id: "ky-thuat",
    name: "Kỹ thuật",
    emoji: "🛠️",
    color: "#475569",
    tint: "#f1f5f9",
    edge: "#475569",
    speechLang: "vi-VN",
    icon: Wrench,
  },
  "giao-duc-the-chat": {
    id: "giao-duc-the-chat",
    name: "Giáo dục thể chất",
    emoji: "🏃",
    color: "#0d9488",
    tint: "#ecfdf9",
    edge: "#0d9488",
    speechLang: "vi-VN",
    icon: Activity,
  },
  "hoat-dong-trai-nghiem": {
    id: "hoat-dong-trai-nghiem",
    name: "Hoạt động trải nghiệm",
    emoji: "🧭",
    color: "#9333ea",
    tint: "#faf5ff",
    edge: "#9333ea",
    speechLang: "vi-VN",
    icon: Compass,
  },
  "kien-thuc-chung": {
    id: "kien-thuc-chung",
    name: "Kiến thức chung",
    emoji: "🧠",
    color: "#0f766e",
    tint: "#e6f7f4",
    edge: "#0f766e",
    speechLang: "vi-VN",
    icon: Lightbulb,
  },
};

export const SUBJECT_LIST = SUBJECT_CODES.map((id) => SUBJECT_META[id]);

export const SUBJECT_GROUPS: {
  name: string;
  subjectIds: SubjectId[];
}[] = [
  {
    name: "Môn học nền tảng",
    subjectIds: ["toan", "tieng-viet", "van-hoc", "tieng-anh"],
  },
  {
    name: "Khoa học & công nghệ",
    subjectIds: [
      "sinh-hoc",
      "vat-li",
      "hoa-hoc",
      "cong-nghe",
      "ky-thuat",
      "ai-digital",
      "kien-thuc-chung",
    ],
  },
  {
    name: "Xã hội & kỹ năng sống",
    subjectIds: [
      "lich-su",
      "dia-li",
      "dao-duc",
      "gdcd",
      "hoat-dong-trai-nghiem",
    ],
  },
  {
    name: "Nghệ thuật & thể chất",
    subjectIds: ["my-thuat", "am-nhac", "giao-duc-the-chat"],
  },
];

export function isSubjectId(value: string | undefined): value is SubjectId {
  return !!value && (SUBJECT_CODES as readonly string[]).includes(value);
}

export function getSubject(value: string | undefined): SubjectMeta | null {
  return isSubjectId(value) ? SUBJECT_META[value] : null;
}

export const ALL_GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

export function isSubjectAvailableForGrade(
  subjectId: SubjectId,
  grade: number,
): boolean {
  if (subjectId === "van-hoc" || subjectId === "sinh-hoc") return grade >= 6;
  if (subjectId === "lich-su" || subjectId === "dia-li") return grade >= 3;
  if (subjectId === "vat-li" || subjectId === "hoa-hoc") return grade >= 6;
  if (subjectId === "cong-nghe") return grade >= 3;
  if (subjectId === "ky-thuat") return grade >= 4;
  if (subjectId === "dao-duc") return grade <= 5;
  if (subjectId === "gdcd") return grade >= 6;
  return true;
}
