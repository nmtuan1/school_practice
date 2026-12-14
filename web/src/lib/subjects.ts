import {
  Bot,
  BookOpen,
  Calculator,
  FlaskConical,
  Globe2,
  Languages,
  Landmark,
  Atom,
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
};

export const SUBJECT_LIST = SUBJECT_CODES.map((id) => SUBJECT_META[id]);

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
  if (subjectId === "lich-su" || subjectId === "dia-li") return grade >= 3;
  if (subjectId === "vat-li" || subjectId === "hoa-hoc") return grade >= 6;
  return true;
}
