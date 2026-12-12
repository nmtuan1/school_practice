# Project Overview: Hệ Thống Luyện Thi & Ôn Tập Lớp 1–12 (Ưu tiên Lớp 1)

## 1. Mục tiêu & Đối tượng sử dụng
- **Mục đích:** Xây dựng ứng dụng web luyện tập các dạng bài tập theo đề cương ôn tập để chuẩn bị cho các kỳ thi của lớp.
- **Lộ trình khối lớp:** Hỗ trợ cấu trúc từ **Lớp 1 đến Lớp 12**, ưu tiên triển khai hoàn thiện **Lớp 1** trước (các lớp 2–12 hiển thị trạng thái mở khóa theo cấu hình Admin).
- **4 môn trọng tâm ở Lớp 1:**
  1. `toan` — Toán
  2. `tieng-viet` — Tiếng Việt
  3. `tieng-anh` — Tiếng Anh (bám sát đề cương Hệ thống Trường Khai Nguyên - Inspire Schools: Unit 6–9)
  4. `ai-digital` — AI & Digital
- **Đối tượng người dùng & UX:**
  - **Học sinh Lớp 1 (6–7 tuổi) & Phụ huynh:** Giao diện trực quan, nút bấm lớn (`>= 48px`), ít chữ rườm rà, nhiều biểu tượng/emoji, hỗ trợ đọc câu hỏi bằng giọng nói (`Web Speech API`), phản hồi khích lệ tức thì, mặc định **tắt đồng hồ đếm ngược** để tránh gây áp lực tâm lý cho trẻ.
  - **Admin / Giáo viên (`ISP_ADMIN`):** Quản lý danh sách tài khoản lớp, reset mật khẩu, bật/tắt khối lớp & môn học, cấu hình chế độ làm bài và **tạo/xuất bản bộ đề mới trực tiếp trên web**.

---

## 2. Tech Stack & Kiến trúc hệ thống
- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide Icons (UI khởi tạo từ Kombai).
- **Backend / API:** Next.js API-only service trong `Backend/`, tách process khỏi frontend; frontend proxy `/api/*` để cookie phiên cùng origin.
- **Database:** Supabase (PostgreSQL - gói miễn phí).
- **Cấu trúc mã nguồn:** `web/` chứa frontend, `Backend/` chứa API/auth và xử lý server, `Datable/` chứa schema, kiểu dữ liệu và seed.
- **Authentication:** Tự quản lý theo mô hình `username` + `password_hash` (`pgcrypto` / `bcrypt`) trong bảng `public.users` (không ép phụ huynh tạo email; Admin cấp sẵn tài khoản và bé/phụ huynh có thể tự đổi mật khẩu).
- **Bảo mật truy cập DB:**
  - Bật **Row Level Security (RLS)** trên toàn bộ bảng của Supabase.
  - **KHÔNG** gọi trực tiếp Supabase từ browser bằng `anon key` để đọc/ghi bảng `users` hay `quiz_attempts`.
  - Mọi thao tác xác thực, đổi mật khẩu, lưu kết quả, tạo đề và chỉnh setting đều đi qua API service trong `Backend/`, sử dụng `SUPABASE_SECRET_KEY` và phiên HttpOnly Cookie.

---

## 3. Cấu trúc Database (Supabase PostgreSQL)

### 3.1. `public.users` — Tài khoản học sinh & Admin
- `id` (`UUID`, PK)
- `username` (`TEXT`, UNIQUE): Định dạng `ISP_01` .. `ISP_21` cho học sinh và `ISP_ADMIN` cho quản trị viên.
- `password_hash` (`TEXT`): Mật khẩu mã hóa bằng `crypt(..., gen_salt('bf'))`.
- `full_name` (`TEXT`): Họ tên hiển thị (ví dụ: `Huỳnh Trần Phúc An`, ..., `Thiên Kim`).
- `avatar_icon` (`TEXT`): Biểu tượng con vật đại diện (`🦁`, `🐰`, `🐱`, ...).
- `grade` (`SMALLINT`, `1..12`, default `1`)
- `class_name` (`TEXT`, default `'1A'`)
- `role` (`TEXT`: `'student' | 'admin'`)
- `total_stars` (`INTEGER`, default `0`)
- `is_active` (`BOOLEAN`, default `TRUE`)
- `must_change_password` (`BOOLEAN`, default `FALSE`)
- `password_changed_at`, `last_login_at`, `created_at`, `updated_at` (`TIMESTAMPTZ`)

### 3.2. `public.quizzes` — Kho bộ đề luyện tập
- `id` (`TEXT`, PK): Mã đề duy nhất (ví dụ: `g1_eng_u6`, `g1_toan_08`).
- `grade` (`SMALLINT`, `1..12`)
- `subject` (`TEXT`): `'toan' | 'tieng-viet' | 'tieng-anh' | 'ai-digital'`
- `topic` (`TEXT`): Tên chuyên đề / Unit.
- `title` (`TEXT`): Tên bộ đề hiển thị cho học sinh.
- `description` (`TEXT`, nullable)
- `questions` (`JSONB`): Mảng các câu hỏi của đề.
- `question_count` (`INTEGER`): Tổng số câu hỏi trong đề.
- `sort_order` (`INTEGER`)
- `is_published` (`BOOLEAN`, default `TRUE`)
- `created_by` (`UUID`, FK -> `users.id`)

### 3.3. `public.quiz_attempts` — Lịch sử từng lượt làm bài
- `id` (`UUID`, PK)
- `user_id` (`UUID`, FK -> `users.id`)
- `quiz_id` (`TEXT`, FK -> `quizzes.id`)
- `grade` (`SMALLINT`), `subject` (`TEXT`)
- `score` (`INTEGER`), `total_questions` (`INTEGER`), `accuracy_pct` (`NUMERIC(5,2)`)
- `stars_earned` (`SMALLINT`, `0..3`)
- `duration_seconds` (`INTEGER`, nullable)
- `wrong_question_ids` (`JSONB`): Mảng ID các câu bé làm sai để phục vụ tính năng **"Luyện lại câu đã sai"**.
- `answers_snapshot` (`JSONB`, nullable)
- `completed_at` (`TIMESTAMPTZ`)

### 3.4. `public.user_subject_progress` — Tổng hợp tiến độ theo môn
- Composite PK: `(user_id, grade, subject)`
- Lưu `attempts_count`, `completed_quizzes_count`, `best_accuracy_pct`, `stars_earned`, `weak_question_ids` (`JSONB`), `last_practiced_at` để màn hình Dashboard hiển thị tiến độ ngay lập tức.

### 3.5. `public.app_settings` — Cấu hình hệ thống cho Admin
- `key` (`TEXT`, PK) & `value` (`JSONB`):
  - `enabled_grades`: `[1]`
  - `grade_1_subjects`: `{"toan": true, "tieng-viet": true, "tieng-anh": true, "ai-digital": true}`
  - `quiz_player_config`: `{"show_timer": false, "allow_hint": true, "enable_tts": true, "min_password_length": 4}`

---

## 4. Chuẩn dữ liệu câu hỏi (`quizzes.questions` JSONB)

Mọi bộ đề (dù nạp qua SQL seed hay tạo từ giao diện Admin Quiz Builder) đều tuân theo 3 dạng câu hỏi chuẩn sau:

```json
[
  {
    "id": "q1",
    "type": "multiple_choice",
    "prompt": "Chọn từ đúng với hình ảnh người bà (Grandma).",
    "visual": "👵",
    "options": ["grandma", "grandpa", "aunt", "uncle"],
    "correctAnswer": "grandma",
    "hint": "Bà trong tiếng Anh là grandma.",
    "explanation": "Grandma nghĩa là bà."
  },
  {
    "id": "q2",
    "type": "true_false",
    "prompt": "Con nên chia sẻ mật khẩu tài khoản cho người lạ biết.",
    "visual": "🔒❓",
    "correctAnswer": false,
    "hint": "Mật khẩu giống như chìa khóa nhà mình.",
    "explanation": "Sai. Không nên chia sẻ mật khẩu cho người lạ."
  },
  {
    "id": "q3",
    "type": "fill_blank",
    "prompt": "Điền từ còn thiếu: w _ n d o w (cửa sổ)",
    "visual": "🪟",
    "keypadType": "letter",
    "correctAnswer": "i",
    "hint": "Chữ cái đứng giữa w và n trong từ window là chữ i.",
    "explanation": "Window nghĩa là cửa sổ."
  }
]
```

---

## 5. Các màn hình & Luồng chức năng chính
1. **Login (`/login`):** Đăng nhập bằng `username` + `password`, có nút hiện/ẩn mật khẩu, ghi nhớ đăng nhập.
2. **Grade & Subject Hub (`/dashboard`):** Thanh chọn khối `Lớp 1`–`Lớp 12` (khóa các lớp chưa mở theo `app_settings`), 4 thẻ môn học Lớp 1 kèm tiến độ sao và nút ôn câu hay sai.
3. **Subject Quizzes (`/subjects/[subject]`):** Danh sách đề theo môn + nút luyện lại các câu đã làm sai.
4. **Interactive Quiz Player (`/quiz/[quizId]`):** Chế độ tập trung, thanh tiến trình, nút loa đọc đề (Text-to-Speech), bàn phím ảo số/chữ cho dạng `fill_blank`, gợi ý (`hint`) và giải thích ngay sau mỗi câu.
5. **Quiz Result (`/quiz/[quizId]/result`):** Tổng kết số câu đúng, số sao đạt được (1–3 sao), danh sách câu sai và lưu kết quả vào `quiz_attempts` + `user_subject_progress` + cộng `users.total_stars`.
6. **Learning History (`/history`):** Lọc lịch sử làm bài theo môn, xem điểm số, thời gian và làm lại đề.
7. **Profile & Change Password (`/profile`):** Đổi avatar con vật và đổi mật khẩu cá nhân.
8. **Admin Panel (`/admin/settings` & `/admin/quiz-builder`):**
   - Bật/tắt khối lớp, môn học và quy tắc làm bài (`app_settings`).
   - Quản lý danh sách học sinh (`ISP_01`..`ISP_21`), thêm học sinh mới, reset mật khẩu về mặc định.
   - **Quiz Builder:** Tạo bộ đề mới (chọn khối, môn, tên đề, số lượng câu `5/7/10`, cấu hình từng câu theo dạng `multiple_choice` / `true_false` / `fill_blank`, nhập đáp án và xuất bản thẳng vào `public.quizzes`).

---

## 6. Quy tắc phát triển cho AI Assistant trong VS Code
- Giữ đồng bộ giữa **TypeScript types** trong `Datable/`, **UI components** trong `web/` và **Supabase Schema**.
- Đặt `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và `SESSION_SECRET` trong môi trường server của `Backend/`; không đưa secret vào frontend.
- Không làm lộ `password_hash` trong bất kỳ API response nào trả về client.
- Đảm bảo mọi text hiển thị cho học sinh và phụ huynh dùng **tiếng Việt tự nhiên, thân thiện** (ngoại trừ nội dung câu hỏi/từ vựng của môn Tiếng Anh).