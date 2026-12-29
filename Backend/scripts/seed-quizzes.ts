import { loadEnvConfig } from "@next/env";
import { MOCK_QUIZZES } from "@hocvui/datatable/mockQuizzes";
import type { Question } from "@hocvui/datatable/types";
import {
  assignUnassignedPublishedQuizzes,
  currentAcademicYear,
} from "../src/lib/server/academic-years";
import { getSupabase } from "../src/lib/server/supabase";

loadEnvConfig(process.cwd());

const adminUsername = (process.env.SEED_ADMIN_USERNAME ?? "ISP_ADMIN")
  .trim()
  .toLowerCase();

function databaseQuestion(question: Question) {
  const common = {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    visual: question.stage,
    hint: question.hint,
    explanation: question.explanation,
    speechLang: question.speechLang,
  };
  if (question.type === "multiple_choice") {
    return {
      ...common,
      options: question.options.map((option) => option.label),
      correctAnswer:
        question.options.find(
          (option) => option.id === question.correctOptionId,
        )?.label ?? "",
    };
  }
  if (question.type === "multiple_select") {
    return {
      ...common,
      options: question.options,
      correctOptionIds: question.correctOptionIds,
    };
  }
  if (question.type === "true_false") {
    return { ...common, correctAnswer: question.correct };
  }
  if (question.type === "matching") {
    return {
      ...common,
      pairs: question.pairs,
      subType: question.subType,
      imageUrl: question.imageUrl,
    };
  }
  return {
    ...common,
    correctAnswer: question.correctAnswer,
    keypadType: question.keypad,
  };
}

async function seedQuizzes() {
  const supabase = getSupabase();
  const { data: admin, error: adminError } = await supabase
    .from("users")
    .select("id")
    .eq("username", adminUsername)
    .eq("role", "admin")
    .maybeSingle();
  if (adminError) {
    throw new Error(`Không thể tìm tài khoản admin: ${adminError.message}`);
  }
  if (!admin) {
    throw new Error(
      `Không tìm thấy tài khoản admin "${adminUsername}". Hãy tạo admin trước khi nạp đề.`,
    );
  }

  const quizzes = MOCK_QUIZZES.map((quiz) => ({
    id: quiz.id,
    bank_id: quiz.id,
    version: 1,
    grade: quiz.grade,
    subject: quiz.subject,
    topic: quiz.topic,
    title: quiz.title,
    description: quiz.description ?? null,
    questions: quiz.questions.map(databaseQuestion),
    question_count: quiz.questions.length,
    sort_order: quiz.sortOrder,
    is_published: quiz.isPublished,
    created_by: admin.id,
  }));
  const { error: quizError } = await supabase
    .from("quizzes")
    .upsert(quizzes, { onConflict: "id", ignoreDuplicates: true });
  if (quizError) {
    throw new Error(`Không thể nạp bộ đề mẫu: ${quizError.message}`);
  }

  const { error: englishQuizError } = await supabase
    .from("quizzes")
    .upsert(
      quizzes.filter((quiz) => quiz.subject === "tieng-anh"),
      { onConflict: "id" },
    );
  if (englishQuizError) {
    throw new Error(`Không thể cập nhật đề tiếng Anh: ${englishQuizError.message}`);
  }

  const { error: settingsError } = await supabase.from("app_settings").upsert(
    [
      { key: "enabled_grades", value: [1] },
      {
        key: "grade_1_subjects",
        value: {
          toan: true,
          "tieng-viet": true,
          "van-hoc": false,
          "tieng-anh": true,
          "am-nhac": true,
          "my-thuat": true,
          "dao-duc": true,
          gdcd: false,
          "ai-digital": true,
          "lich-su": false,
          "dia-li": false,
          "vat-li": false,
          "hoa-hoc": false,
          "sinh-hoc": false,
          "cong-nghe": false,
          "ky-thuat": false,
          "giao-duc-the-chat": true,
          "hoat-dong-trai-nghiem": true,
          "kien-thuc-chung": true,
        },
      },
      {
        key: "quiz_player_config",
        value: {
          show_timer: false,
          allow_hint: true,
          enable_tts: true,
          min_password_length: 4,
        },
      },
    ],
    { onConflict: "key", ignoreDuplicates: true },
  );
  if (settingsError) {
    throw new Error(`Không thể khởi tạo cài đặt: ${settingsError.message}`);
  }

  const academicYear = await currentAcademicYear(supabase);
  if (!academicYear) {
    throw new Error("Không tìm thấy niên khóa hiện tại để gán các bộ đề.");
  }
  const assignmentCount = await assignUnassignedPublishedQuizzes(
    supabase,
    academicYear.id,
  );

  console.log(`Đã nạp ${quizzes.length} bộ đề Lớp 1.`);
  console.log(
    `Đã bổ sung phân công cho ${assignmentCount} bộ đề chưa được gán trong niên khóa ${academicYear.code}.`,
  );
}

void seedQuizzes().catch((error: unknown) => {
  console.error("Nạp dữ liệu thất bại:", error);
  process.exitCode = 1;
});
