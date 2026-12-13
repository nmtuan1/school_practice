-- ============================================================================
-- EXAM PREP APP - COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Target: Grade 1 -> 12 (Priority Grade 1: Toan, Tieng Viet, Tieng Anh, AI & Digital)
-- Auth model: Custom username + hashed password (verified via backend/server API)
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- TABLE 1: users (Học sinh & Admin/Giáo viên quản lý)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  avatar_icon TEXT NOT NULL DEFAULT '🦁',
  grade SMALLINT NOT NULL DEFAULT 1 CHECK (grade BETWEEN 1 AND 12),
  class_name TEXT NOT NULL DEFAULT '1A',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin', 'teacher')),
  total_stars INTEGER NOT NULL DEFAULT 0 CHECK (total_stars >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  password_changed_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT username_format_chk CHECK (char_length(username) BETWEEN 3 AND 50)
);

ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users
  ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'admin', 'teacher'));

CREATE INDEX IF NOT EXISTS idx_users_grade_class ON public.users (grade, class_name);
CREATE INDEX IF NOT EXISTS idx_users_role_active ON public.users (role, is_active);

-- ============================================================================
-- TABLE 2: quizzes (Bộ đề / Chuyên đề luyện tập theo khối & môn)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quizzes (
  id TEXT PRIMARY KEY, -- Ví dụ: 'g1_toan_hk1_01'
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  subject TEXT NOT NULL, -- 'toan' | 'tieng-viet' | 'tieng-anh' | 'ai-digital' | ...
  topic TEXT NOT NULL, -- Ví dụ: 'Phép cộng trong phạm vi 10'
  title TEXT NOT NULL, -- Tên bài luyện tập hiển thị cho bé
  description TEXT,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  question_count INTEGER NOT NULL DEFAULT 0 CHECK (question_count >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT questions_is_array_chk CHECK (jsonb_typeof(questions) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_quizzes_grade_subject_pub
  ON public.quizzes (grade, subject, is_published, sort_order);

-- ============================================================================
-- TABLE 3: quiz_attempts (Lịch sử từng lần làm bài của học sinh)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE RESTRICT,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  subject TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (accuracy_pct BETWEEN 0 AND 100),
  stars_earned SMALLINT NOT NULL DEFAULT 0 CHECK (stars_earned BETWEEN 0 AND 3),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  wrong_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers_snapshot JSONB, -- Tùy chọn: lưu đáp án bé chọn nếu cần xem lại chi tiết
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT score_lte_total_chk CHECK (score <= total_questions),
  CONSTRAINT wrong_ids_array_chk CHECK (jsonb_typeof(wrong_question_ids) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_attempts_user_completed
  ON public.quiz_attempts (user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_user_subject
  ON public.quiz_attempts (user_id, grade, subject);
CREATE INDEX IF NOT EXISTS idx_attempts_quiz_id
  ON public.quiz_attempts (quiz_id);

-- ============================================================================
-- TABLE 4: quiz_tracking_sessions (Phiên làm bài đang diễn ra)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_tracking_sessions (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, quiz_id)
);

CREATE INDEX IF NOT EXISTS idx_quiz_tracking_sessions_quiz
  ON public.quiz_tracking_sessions (quiz_id, last_seen_at DESC);

-- ============================================================================
-- TABLE 5: quiz_reminders (Lời nhắc làm bài gửi cho học sinh)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dismissed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quiz_reminders_student
  ON public.quiz_reminders (student_id, dismissed_at, created_at DESC);

-- ============================================================================
-- TABLE 6: user_subject_progress (Tổng hợp tiến độ theo từng môn cho nhanh)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_subject_progress (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  subject TEXT NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0 CHECK (attempts_count >= 0),
  completed_quizzes_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_quizzes_count >= 0),
  best_accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (best_accuracy_pct BETWEEN 0 AND 100),
  stars_earned INTEGER NOT NULL DEFAULT 0 CHECK (stars_earned >= 0),
  weak_question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_practiced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  PRIMARY KEY (user_id, grade, subject),
  CONSTRAINT weak_ids_array_chk CHECK (jsonb_typeof(weak_question_ids) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_progress_user_grade
  ON public.user_subject_progress (user_id, grade);

-- ============================================================================
-- TABLE 7: student_comment_messages (Trao đổi nhận xét giữa giáo viên và học sinh)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_comment_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  attempt_id UUID REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('student', 'admin', 'teacher')),
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_comment_messages_thread
  ON public.student_comment_messages (student_id, attempt_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.student_comment_messages
  TO service_role;
ALTER TABLE public.student_comment_messages ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- TABLE 8: app_settings (Cấu hình hệ thống do Admin quản lý)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Giá trị cấu hình mặc định ban đầu
INSERT INTO public.app_settings (key, value, description)
VALUES
  (
    'enabled_grades',
    '[1]'::jsonb,
    'Danh sách các khối lớp đang mở cho học sinh (1..12)'
  ),
  (
    'grade_1_subjects',
    '{"toan": true, "tieng-viet": true, "tieng-anh": true, "ai-digital": true}'::jsonb,
    'Trạng thái bật/tắt từng môn ở Lớp 1'
  ),
  (
    'quiz_player_config',
    '{"show_timer": false, "allow_hint": true, "enable_tts": true, "min_password_length": 4}'::jsonb,
    'Cấu hình chế độ làm bài và độ dài mật khẩu tối thiểu'
  )
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- TRIGGER FUNCTION: Tự động cập nhật cột updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_quizzes_updated_at ON public.quizzes;
CREATE TRIGGER trg_quizzes_updated_at
BEFORE UPDATE ON public.quizzes
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_progress_updated_at ON public.user_subject_progress;
CREATE TRIGGER trg_progress_updated_at
BEFORE UPDATE ON public.user_subject_progress
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON public.app_settings;
CREATE TRIGGER trg_app_settings_updated_at
BEFORE UPDATE ON public.app_settings
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Lưu kết quả, sao và tiến độ trong cùng một transaction.
CREATE OR REPLACE FUNCTION public.record_quiz_attempt(
  p_user_id UUID,
  p_quiz_id TEXT,
  p_grade SMALLINT,
  p_subject TEXT,
  p_score INTEGER,
  p_total_questions INTEGER,
  p_accuracy_pct NUMERIC,
  p_stars_earned SMALLINT,
  p_duration_seconds INTEGER,
  p_wrong_question_ids JSONB,
  p_answers_snapshot JSONB
)
RETURNS SETOF public.quiz_attempts
LANGUAGE plpgsql
AS $$
DECLARE
  v_attempt public.quiz_attempts;
  v_is_first_completion BOOLEAN;
  v_weak_question_ids JSONB;
BEGIN
  IF p_total_questions <= 0
    OR p_score < 0
    OR p_score > p_total_questions
    OR p_accuracy_pct < 0
    OR p_accuracy_pct > 100
    OR p_stars_earned < 0
    OR p_stars_earned > 3
    OR p_duration_seconds < 0
    OR jsonb_typeof(p_wrong_question_ids) <> 'array'
    OR (p_answers_snapshot IS NOT NULL AND jsonb_typeof(p_answers_snapshot) <> 'object')
  THEN
    RAISE EXCEPTION 'Invalid quiz attempt data';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.users u
    JOIN public.quizzes q ON q.id = p_quiz_id
    WHERE u.id = p_user_id
      AND u.role = 'student'
      AND u.is_active
      AND u.grade = p_grade
      AND q.grade = p_grade
      AND q.subject = p_subject
      AND q.is_published
  ) THEN
    RAISE EXCEPTION 'User or published quiz is not valid';
  END IF;

  PERFORM 1
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  SELECT NOT EXISTS (
    SELECT 1
    FROM public.quiz_attempts
    WHERE user_id = p_user_id AND quiz_id = p_quiz_id
  ) INTO v_is_first_completion;

  INSERT INTO public.quiz_attempts (
    user_id, quiz_id, grade, subject, score, total_questions,
    accuracy_pct, stars_earned, duration_seconds, wrong_question_ids,
    answers_snapshot
  )
  VALUES (
    p_user_id, p_quiz_id, p_grade, p_subject, p_score, p_total_questions,
    p_accuracy_pct, p_stars_earned, p_duration_seconds, p_wrong_question_ids,
    p_answers_snapshot
  )
  RETURNING * INTO v_attempt;

  UPDATE public.users
  SET total_stars = total_stars + p_stars_earned
  WHERE id = p_user_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(question_id)), '[]'::jsonb)
  INTO v_weak_question_ids
  FROM (
    SELECT DISTINCT question_id
    FROM (
      SELECT jsonb_array_elements_text(p_wrong_question_ids) AS question_id
      UNION ALL
      SELECT jsonb_array_elements_text(
        COALESCE(
          (
            SELECT weak_question_ids
            FROM public.user_subject_progress
            WHERE user_id = p_user_id
              AND grade = p_grade
              AND subject = p_subject
          ),
          '[]'::jsonb
        )
      ) AS question_id
    ) AS all_weak_questions
  ) AS unique_weak_questions;

  INSERT INTO public.user_subject_progress (
    user_id, grade, subject, attempts_count, completed_quizzes_count,
    best_accuracy_pct, stars_earned, weak_question_ids, last_practiced_at
  )
  VALUES (
    p_user_id, p_grade, p_subject, 1,
    CASE WHEN v_is_first_completion THEN 1 ELSE 0 END,
    p_accuracy_pct, p_stars_earned, v_weak_question_ids, NOW()
  )
  ON CONFLICT (user_id, grade, subject) DO UPDATE
  SET attempts_count = public.user_subject_progress.attempts_count + 1,
      completed_quizzes_count =
        public.user_subject_progress.completed_quizzes_count
        + CASE WHEN v_is_first_completion THEN 1 ELSE 0 END,
      best_accuracy_pct = GREATEST(
        public.user_subject_progress.best_accuracy_pct,
        EXCLUDED.best_accuracy_pct
      ),
      stars_earned =
        public.user_subject_progress.stars_earned + EXCLUDED.stars_earned,
      weak_question_ids = v_weak_question_ids,
      last_practiced_at = NOW();

  RETURN NEXT v_attempt;
END;
$$;

REVOKE ALL ON FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB
) TO service_role;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Bật RLS cho toàn bộ bảng; truy cập dữ liệu thực hiện qua Backend API
-- dùng Service Role để bảo vệ password_hash và lịch sử học tập.
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_tracking_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subject_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_comment_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- The API uses the Supabase secret key (service_role). RLS bypass does not
-- replace PostgreSQL object privileges, so grant the server role table access.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;