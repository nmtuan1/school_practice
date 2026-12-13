import {
  staffUser,
  ApiError,
  errorResponse,
  readJson,
} from "@/lib/server/auth";
import { settingsFromRows } from "@/lib/server/models";
import { getSupabase } from "@/lib/server/supabase";
import { SUBJECT_CODES, type AppSettings } from "@/lib/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeGradeSubjects(
  current: AppSettings["gradeSubjects"],
  patch: Partial<AppSettings["gradeSubjects"]> | undefined,
): AppSettings["gradeSubjects"] {
  const merged = { ...current };
  if (!patch) return merged;
  for (const [grade, subjects] of Object.entries(patch)) {
    const gradeNumber = Number(grade);
    if (
      Number.isInteger(gradeNumber) &&
      gradeNumber >= 1 &&
      gradeNumber <= 12 &&
      isRecord(subjects)
    ) {
      merged[gradeNumber] = {
        ...current[gradeNumber],
        ...subjects,
      };
    }
  }
  return merged;
}

export async function PATCH(request: Request) {
  try {
    const staff = await staffUser();
    const patch = (await readJson(request)) as Partial<AppSettings>;
    const db = getSupabase();
    const { data: rows, error: readError } = await db
      .from("app_settings")
      .select("key, value");
    if (readError) throw new Error(readError.message);
    const current = settingsFromRows(rows ?? []);
    const nextGrade1Subjects = {
      ...current.grade1Subjects,
      ...patch.grade1Subjects,
    };
    const nextGradeSubjects = mergeGradeSubjects(
      current.gradeSubjects,
      patch.gradeSubjects,
    );
    nextGradeSubjects[1] = {
      ...nextGradeSubjects[1],
      ...nextGrade1Subjects,
    };
    const next: AppSettings = {
      enabledGrades: patch.enabledGrades ?? current.enabledGrades,
      grade1Subjects: nextGrade1Subjects,
      gradeSubjects: nextGradeSubjects,
      quizPlayer: { ...current.quizPlayer, ...patch.quizPlayer },
    };

    if (
      !Array.isArray(next.enabledGrades) ||
      next.enabledGrades.some(
        (grade) =>
          !Number.isInteger(grade) || grade < 1 || grade > 12,
      ) ||
      new Set(next.enabledGrades).size !== next.enabledGrades.length ||
      !isRecord(next.grade1Subjects) ||
      SUBJECT_CODES.some(
        (subject) => typeof next.grade1Subjects[subject] !== "boolean",
      ) ||
      !isRecord(next.gradeSubjects) ||
      Array.from({ length: 12 }, (_, index) => index + 1).some((grade) => {
        const subjects = next.gradeSubjects[grade];
        return (
          !isRecord(subjects) ||
          SUBJECT_CODES.some(
            (subject) => typeof subjects[subject] !== "boolean",
          )
        );
      }) ||
      typeof next.quizPlayer.showTimer !== "boolean" ||
      typeof next.quizPlayer.allowHint !== "boolean" ||
      typeof next.quizPlayer.enableTts !== "boolean" ||
      !Number.isInteger(next.quizPlayer.minPasswordLength) ||
      next.quizPlayer.minPasswordLength < 4 ||
      next.quizPlayer.minPasswordLength > 12
    ) {
      throw new ApiError("Cài đặt gửi lên chưa hợp lệ.", 400);
    }

    const values: { key: string; value: unknown; updated_by: string }[] = [];
    if (patch.enabledGrades !== undefined) {
      values.push({
        key: "enabled_grades",
        value: next.enabledGrades,
        updated_by: staff.id,
      });
    }
    if (patch.grade1Subjects !== undefined) {
      values.push({
        key: "grade_1_subjects",
        value: next.grade1Subjects,
        updated_by: staff.id,
      });
    }
    if (
      patch.gradeSubjects !== undefined ||
      patch.grade1Subjects !== undefined
    ) {
      values.push({
        key: "grade_subjects",
        value: next.gradeSubjects,
        updated_by: staff.id,
      });
    }
    if (patch.quizPlayer !== undefined) {
      values.push({
        key: "quiz_player_config",
        value: {
          show_timer: next.quizPlayer.showTimer,
          allow_hint: next.quizPlayer.allowHint,
          enable_tts: next.quizPlayer.enableTts,
          min_password_length: next.quizPlayer.minPasswordLength,
        },
        updated_by: staff.id,
      });
    }
    if (values.length > 0) {
      const { error } = await db
        .from("app_settings")
        .upsert(values, { onConflict: "key" });
      if (error) throw new Error(`Không thể lưu cài đặt: ${error.message}`);
    }
    return Response.json({ settings: next });
  } catch (error) {
    return errorResponse(error);
  }
}
