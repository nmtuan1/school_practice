import type {
  FillBlankQuestion,
  KeypadType,
  MultipleChoiceQuestion,
  Question,
  Quiz,
  SpeechLang,
  SubjectId,
  TrueFalseQuestion,
} from "./types";

interface QuestionExtras {
  stage?: string;
  hint?: string;
  speechLang?: SpeechLang;
}

function mc(
  id: string,
  prompt: string,
  options: string[],
  correctIndex: number,
  explanation: string,
  extras: QuestionExtras = {},
): MultipleChoiceQuestion {
  return {
    id,
    type: "multiple_choice",
    prompt,
    options: options.map((label, i) => ({ id: `${id}_o${i + 1}`, label })),
    correctOptionId: `${id}_o${correctIndex + 1}`,
    explanation,
    ...extras,
  };
}

function tf(
  id: string,
  prompt: string,
  correct: boolean,
  explanation: string,
  extras: QuestionExtras = {},
): TrueFalseQuestion {
  return { id, type: "true_false", prompt, correct, explanation, ...extras };
}

function fb(
  id: string,
  prompt: string,
  correctAnswer: string,
  keypad: KeypadType,
  explanation: string,
  extras: QuestionExtras = {},
): FillBlankQuestion {
  return {
    id,
    type: "fill_blank",
    prompt,
    correctAnswer,
    keypad,
    explanation,
    ...extras,
  };
}

interface QuizSeed {
  id: string;
  subject: SubjectId;
  topic: string;
  title: string;
  questions: Question[];
  description?: string;
}

function quiz(seed: QuizSeed, sortOrder: number): Quiz {
  return {
    ...seed,
    grade: 1,
    questionCount: seed.questions.length,
    sortOrder,
    isPublished: true,
    createdAt: "2026-11-20T08:00:00.000Z",
    createdBy: "u_admin",
  };
}

const TOAN: Question[] = [];
const TOAN_CONG: Question[] = [];
const TOAN_TRU: Question[] = [];
const TOAN_SS: Question[] = [];
const TOAN_DEM: Question[] = [];
const TV_AM: Question[] = [];
const TV_VAN: Question[] = [];
const TV_GHEP: Question[] = [];
const TA_ANIMALS: Question[] = [];
const TA_GREET: Question[] = [];
const TA_COLOURS: Question[] = [];
const AI_SAFE: Question[] = [];
const AI_COMPUTER: Question[] = [];
const AI_ROBOT: Question[] = [];

// ── Toán ─────────────────────────────────────────────────────────────────────
TOAN.push(
  mc(
    "q_toan_hk1_1",
    "Có 3 quả táo, mẹ cho thêm 4 quả táo nữa. Bé đếm xem có tất cả bao nhiêu quả táo?",
    ["5 quả", "6 quả", "7 quả", "8 quả"],
    2,
    "3 + 4 = 7. Ba quả táo thêm bốn quả táo là bảy quả táo.",
    { stage: "🍎🍎🍎 + 🍎🍎🍎🍎 = ?", hint: "Bé đếm từ 3 rồi đếm thêm 4 bước nhé." },
  ),
  tf("q_toan_hk1_2", "Số 5 lớn hơn số 3.", true, "Trên tia số, 5 đứng sau 3 nên 5 lớn hơn 3."),
  fb("q_toan_hk1_3", "Điền số còn thiếu: 2 + 6 = ?", "8", "number", "2 + 6 = 8. Bé đếm thêm 6 bước từ 2 sẽ đến 8."),
  fb(
    "q_toan_hk1_4",
    "Điền số còn thiếu: 8 – 3 = ?",
    "5",
    "number",
    "Đếm lùi 3 bước từ 8: 7, 6, 5. Vậy 8 – 3 = 5.",
    { hint: "Bé đếm lùi 3 bước, bắt đầu từ 8 nhé." },
  ),
  mc("q_toan_hk1_5", "Trong các số 4, 7, 2, 6, số nào lớn nhất?", ["4", "7", "2", "6"], 1, "Số 7 lớn nhất trong bốn số đã cho."),
);

TOAN_CONG.push(
  mc("q_toan_cong_1", "1 + 1 = ?", ["1", "2", "3", "4"], 1, "1 + 1 = 2.", {
    stage: "🟡 + 🟡 = ?",
  }),
  mc("q_toan_cong_2", "4 + 5 = ?", ["8", "9", "10", "7"], 1, "4 + 5 = 9."),
  fb("q_toan_cong_3", "Điền số còn thiếu: 6 + 3 = ?", "9", "number", "6 + 3 = 9."),
  tf("q_toan_cong_4", "2 + 3 bằng 5.", true, "2 + 3 = 5 nên câu này đúng."),
  mc(
    "q_toan_cong_5",
    "Lan có 2 cái kẹo, mẹ cho Lan thêm 3 cái kẹo nữa. Lan có tất cả mấy cái kẹo?",
    ["4 cái", "5 cái", "6 cái", "7 cái"],
    1,
    "2 + 3 = 5. Lan có 5 cái kẹo.",
    { stage: "🍬🍬 + 🍬🍬🍬 = ?" },
  ),
);

TOAN_TRU.push(
  mc("q_toan_tru_1", "9 – 4 = ?", ["4", "5", "6", "3"], 1, "9 – 4 = 5. Đếm lùi 4 bước từ 9: 8, 7, 6, 5."),
  fb("q_toan_tru_2", "Điền số còn thiếu: 7 – 2 = ?", "5", "number", "Đếm lùi 2 bước từ 7: 6, 5. Vậy 7 – 2 = 5."),
  tf("q_toan_tru_3", "10 – 10 bằng 0.", true, "Lấy hết 10 cái thì còn 0 cái."),
  mc(
    "q_toan_tru_4",
    "Có 6 quả bóng bay, bay mất 2 quả. Còn lại mấy quả bóng?",
    ["4 quả", "3 quả", "5 quả", "2 quả"],
    0,
    "6 – 2 = 4. Còn lại 4 quả bóng.",
    { stage: "🎈🎈🎈🎈🎈🎈 − 🎈🎈 = ?" },
  ),
);

TOAN_SS.push(
  mc("q_toan_ss_1", "Điền dấu thích hợp: 4 … 7", ["<", ">", "="], 0, "4 bé hơn 7 nên điền dấu <."),
  mc("q_toan_ss_2", "Số bé nhất trong các số 3, 8, 1, 6 là số nào?", ["3", "8", "1", "6"], 2, "Số 1 bé nhất."),
  tf("q_toan_ss_3", "Số 9 nhỏ hơn số 6.", false, "9 lớn hơn 6 nên câu này sai."),
  fb("q_toan_ss_4", "Điền số vào ô trống: 5 < … < 7", "6", "number", "Số nằm giữa 5 và 7 là 6."),
);

TOAN_DEM.push(
  mc("q_toan_dem_1", "Số liền sau của số 9 là số nào?", ["8", "10", "11", "7"], 1, "Đếm tiếp sau 9 là 10."),
  fb("q_toan_dem_2", "Điền số còn thiếu: 11, 12, …, 14", "13", "number", "Số còn thiếu là 13."),
  mc("q_toan_dem_3", "Số “mười lăm” được viết là số nào?", ["15", "51", "105", "14"], 0, "Mười lăm viết là 15."),
  tf("q_toan_dem_4", "Số 20 gồm 2 chục và 0 đơn vị.", true, "20 = 2 chục + 0 đơn vị."),
);

// ── Tiếng Việt ───────────────────────────────────────────────────────────────
TV_AM.push(
  mc("q_tv_am_1", "Từ nào dưới đây bắt đầu bằng âm “l”?", ["lá", "nón", "na", "nhà"], 0, "Từ “lá” bắt đầu bằng âm l.", {
    stage: "🍃 l …",
  }),
  tf("q_tv_am_2", "Từ “nắng” bắt đầu bằng âm “n”.", true, "“Nắng” đọc là n-ắng, bắt đầu bằng âm n."),
  mc("q_tv_am_3", "Từ nào dưới đây có âm đầu là “nh”?", ["nhà", "lá", "nơ", "lê"], 0, "Từ “nhà” có âm đầu là nh."),
  fb(
    "q_tv_am_4",
    "Điền âm đầu còn thiếu: … on mèo",
    "c",
    "letter",
    "Từ đúng là “con mèo”, bắt đầu bằng âm c.",
    { stage: "🐈 … on mèo", hint: "Bé đọc to: “con mèo”." },
  ),
  tf("q_tv_am_5", "“Lê” và “nê” là hai từ giống nhau.", false, "Hai từ khác âm đầu nên đọc khác nhau."),
);

TV_VAN.push(
  mc(
    "q_tv_van_1",
    "Tiếng “bà” mang dấu thanh gì?",
    ["dấu huyền", "dấu sắc", "dấu hỏi", "không dấu"],
    0,
    "“Bà” mang dấu huyền.",
    { stage: "👵 bà" },
  ),
  mc("q_tv_van_2", "Tiếng nào dưới đây mang dấu sắc?", ["cá", "cà", "cả", "ca"], 0, "“Cá” mang dấu sắc."),
  mc("q_tv_van_3", "Tiếng “mẹ” mang dấu thanh gì?", ["dấu nặng", "dấu huyền", "dấu ngã", "dấu sắc"], 0, "“Mẹ” mang dấu nặng."),
  tf("q_tv_van_4", "Tiếng “vở” mang dấu hỏi.", true, "“Vở” mang dấu hỏi."),
);

TV_GHEP.push(
  mc("q_tv_ghep_1", "Ghép “b” với “a” được tiếng nào?", ["ba", "ab", "bà", "be"], 0, "b + a = ba."),
  fb("q_tv_ghep_2", "Ghép “m” với “e” được tiếng nào?", "me", "letter", "m + e = me."),
  tf("q_tv_ghep_3", "Ghép “c” với “a” được tiếng “ca”.", true, "c + a = ca."),
  mc("q_tv_ghep_4", "Tiếng nào dưới đây có vần “an”?", ["bàn", "ba", "bé", "bê"], 0, "“Bàn” có vần an."),
);

// ── Tiếng Anh ────────────────────────────────────────────────────────────────
TA_ANIMALS.push(
  mc(
    "q_ta_animals_1",
    "Which animal says “meow”?",
    ["cat", "dog", "pig", "duck"],
    0,
    "A cat says “meow.”",
    { stage: "🐱 meow", speechLang: "en-US" },
  ),
  mc(
    "q_ta_animals_2",
    "What colour is the sun?",
    ["blue", "red", "yellow", "green"],
    2,
    "The sun is yellow.",
    { stage: "☀️ ?", speechLang: "en-US" },
  ),
  fb(
    "q_ta_animals_3",
    "Complete the word: c _ t",
    "a",
    "letter",
    "The word is “cat.”",
    { stage: "🐱 c _ t", speechLang: "en-US", hint: "The word has three letters: c, a, t." },
  ),
  tf("q_ta_animals_4", "An elephant is a big animal.", true, "An elephant is big.", {
    speechLang: "en-US",
  }),
);

TA_GREET.push(
  mc(
    "q_ta_greet_1",
    "What do you say when you meet a friend?",
    ["Goodbye", "Hello", "Thank you", "Sorry"],
    1,
    "Say “Hello” when you meet a friend.",
    { stage: "👋 ?", speechLang: "en-US" },
  ),
  mc(
    "q_ta_greet_2",
    "Five + two = ?",
    ["seven", "eight", "six", "nine"],
    0,
    "Five plus two is seven.",
    { speechLang: "en-US", hint: "Start at five. Count two more." },
  ),
  tf("q_ta_greet_3", "One is the number 1.", true, "One means 1.", { speechLang: "en-US" }),
  mc("q_ta_greet_4", "What is the number 9 in English?", ["nine", "six", "seven", "ten"], 0, "The number 9 is nine.", {
    stage: "9️⃣ ?",
    speechLang: "en-US",
  }),
);

TA_COLOURS.push(
  mc("q_ta_colours_1", "What colour is the grass?", ["green", "purple", "black", "pink"], 0, "Grass is green.", {
    stage: "🌱 ?",
    speechLang: "en-US",
  }),
  mc("q_ta_colours_2", "How many sides does a square have?", ["three", "four", "five", "six"], 1, "A square has four sides.", {
    stage: "🟦 ?",
    speechLang: "en-US",
  }),
  tf("q_ta_colours_3", "Blue and red are the same colour.", false, "Blue and red are different colours.", {
    speechLang: "en-US",
  }),
  fb(
    "q_ta_colours_4",
    "Complete the word: r e _",
    "d",
    "letter",
    "The word is “red.”",
    { stage: "🟥 r e _", speechLang: "en-US", hint: "The word has three letters: r, e, d." },
  ),
);

// ── AI & Digital ─────────────────────────────────────────────────────────────
AI_SAFE.push(
  mc(
    "q_ai_safe_1",
    "Một người lạ nhắn tin hỏi địa chỉ nhà của bé. Bé nên làm gì?",
    ["Kể hết cho họ", "Hỏi bố mẹ trước", "Gửi ảnh nhà cho họ", "Không nói gì và mở cửa"],
    1,
    "Bé không chia sẻ địa chỉ nhà với người lạ. Bé hỏi bố mẹ trước.",
    { stage: "🏠 👤 ?" },
  ),
  tf(
    "q_ai_safe_2",
    "Một người lạ nhắn tin hỏi mật khẩu của bé. Bé nên gửi mật khẩu cho họ.",
    false,
    "Mật khẩu là bí mật riêng của bé. Người lạ hỏi mật khẩu thì bé không gửi, mà nói với bố mẹ nhé.",
    { stage: "📱 👤 Mật khẩu? 🔒" },
  ),
  tf("q_ai_safe_3", "Bé chỉ nên dùng máy tính khi có bố mẹ hoặc thầy cô bên cạnh.", true, "Có người lớn bên cạnh thì bé dùng máy tính an toàn hơn."),
  mc(
    "q_ai_safe_4",
    "Mật khẩu tốt là mật khẩu như thế nào?",
    ["Dễ đoán như 1234", "Chỉ có một chữ", "Dài và chỉ bé biết", "Viết lên bảng lớp"],
    2,
    "Mật khẩu tốt thì dài và chỉ bé biết, không chia sẻ cho ai.",
    { stage: "🔐 ?" },
  ),
  mc(
    "q_ai_safe_5",
    "Nếu thấy nội dung làm bé sợ trên mạng, bé nên làm gì?",
    ["Kể cho bố mẹ", "Giữ một mình", "Gửi cho bạn", "Xem tiếp"],
    0,
    "Bé kể ngay cho bố mẹ hoặc thầy cô để được giúp.",
    { stage: "😟 💬 ?" },
  ),
);

AI_COMPUTER.push(
  mc(
    "q_ai_computer_1",
    "Bộ phận nào của máy tính dùng để gõ chữ?",
    ["Chuột", "Bàn phím", "Màn hình", "Loa"],
    1,
    "Bàn phím dùng để gõ chữ.",
    { stage: "⌨️ ?" },
  ),
  mc(
    "q_ai_computer_2",
    "Màn hình máy tính dùng để làm gì?",
    ["Hiển thị hình ảnh", "Gõ chữ", "In giấy", "Sạc pin"],
    0,
    "Màn hình hiển thị hình ảnh và chữ.",
    { stage: "🖥️ ?" },
  ),
  tf("q_ai_computer_3", "Máy tính cần điện để hoạt động.", true, "Máy tính cần điện hoặc pin để chạy."),
  mc(
    "q_ai_computer_4",
    "Thiết bị nào dưới đây bé có thể cầm tay?",
    ["Máy tính bảng", "Tủ lạnh", "Ti vi", "Nồi cơm điện"],
    0,
    "Máy tính bảng nhỏ và nhẹ nên bé cầm tay được.",
    { stage: "📱 ?" },
  ),
);

AI_ROBOT.push(
  mc(
    "q_ai_robot_1",
    "Trợ lý giọng nói trong điện thoại là gì?",
    ["Một con robot AI", "Một quyển sách", "Một cái bút", "Một cái ghế"],
    0,
    "Trợ lý giọng nói là một chương trình AI, bé có thể nói chuyện cùng.",
    { stage: "🗣️ 🤖 ?" },
  ),
  tf("q_ai_robot_2", "AI có thể trả lời câu hỏi của bé.", true, "AI trả lời được nhiều câu hỏi, nhưng có lúc còn sai."),
  mc(
    "q_ai_robot_3",
    "Khi AI trả lời sai, bé nên làm gì?",
    ["Tin hoàn toàn", "Hỏi lại thầy cô hoặc bố mẹ", "Xoá máy tính", "Không nói gì"],
    1,
    "Bé hỏi lại thầy cô hoặc bố mẹ để kiểm tra câu trả lời.",
    { stage: "🤖 ❓ ?" },
  ),
  tf("q_ai_robot_4", "Robot tự làm mọi việc mà không cần con người.", false, "Robot do con người tạo ra và điều khiển."),
);

export const MOCK_QUIZZES: Quiz[] = [
  quiz(
    {
      id: "g1_toan_hk1_01",
      subject: "toan",
      topic: "Ôn tập tổng hợp",
      title: "Ôn tập Học kỳ 1 – Đề số 1",
      description: "Ôn lại phép cộng, phép trừ và so sánh số trong phạm vi 10.",
      questions: TOAN,
    },
    1,
  ),
  quiz({ id: "g1_toan_cong10", subject: "toan", topic: "Phép cộng", title: "Phép cộng trong phạm vi 10", questions: TOAN_CONG }, 2),
  quiz({ id: "g1_toan_tru10", subject: "toan", topic: "Phép trừ", title: "Phép trừ trong phạm vi 10", questions: TOAN_TRU }, 3),
  quiz({ id: "g1_toan_sosanh", subject: "toan", topic: "So sánh số", title: "So sánh số trong phạm vi 10", questions: TOAN_SS }, 4),
  quiz({ id: "g1_toan_dem20", subject: "toan", topic: "Đếm số", title: "Đếm và viết số đến 20", questions: TOAN_DEM }, 5),
  quiz({ id: "g1_tv_am_dau", subject: "tieng-viet", topic: "Âm đầu", title: "Âm đầu l và n", questions: TV_AM }, 1),
  quiz({ id: "g1_tv_van", subject: "tieng-viet", topic: "Vần và dấu thanh", title: "Vần và dấu thanh", questions: TV_VAN }, 2),
  quiz({ id: "g1_tv_ghep_van", subject: "tieng-viet", topic: "Ghép vần", title: "Ghép vần đơn giản", questions: TV_GHEP }, 3),
  quiz({ id: "g1_ta_animals", subject: "tieng-anh", topic: "Animals", title: "Animals and Colours", questions: TA_ANIMALS }, 1),
  quiz({ id: "g1_ta_greet", subject: "tieng-anh", topic: "Greetings", title: "Greetings and Numbers", questions: TA_GREET }, 2),
  quiz({ id: "g1_ta_colours", subject: "tieng-anh", topic: "Colours", title: "Colours and Shapes", questions: TA_COLOURS }, 3),
  quiz({ id: "g1_ai_safe", subject: "ai-digital", topic: "An toàn số", title: "An toàn khi dùng máy tính & AI", questions: AI_SAFE }, 1),
  quiz({ id: "g1_ai_computer", subject: "ai-digital", topic: "Thiết bị số", title: "Máy tính là gì?", questions: AI_COMPUTER }, 2),
  quiz({ id: "g1_ai_robot", subject: "ai-digital", topic: "AI quanh bé", title: "Robot và AI quanh bé", questions: AI_ROBOT }, 3),
];
