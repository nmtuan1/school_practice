-- ============================================================================
-- EXAM PREP APP - COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Target: Grade 1 -> 12 (Priority Grade 1: Toan, Tieng Viet, Tieng Anh, AI & Digital)
-- Auth model: Custom username + hashed password (verified via backend/server API)
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- ACADEMIC YEAR AND CLASS STRUCTURE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT academic_year_dates_chk CHECK (end_date > start_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_academic_years_single_current
  ON public.academic_years (is_current)
  WHERE is_current;

CREATE TABLE IF NOT EXISTS public.class_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL
    REFERENCES public.academic_years(id) ON DELETE CASCADE,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  class_name TEXT NOT NULL CHECK (char_length(btrim(class_name)) BETWEEN 1 AND 30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT class_sections_academic_grade_name_uq
    UNIQUE (academic_year_id, grade, class_name)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_class_sections_id_academic_grade
  ON public.class_sections (id, academic_year_id, grade);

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

CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL
    REFERENCES public.academic_years(id) ON DELETE CASCADE,
  class_section_id UUID NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT student_enrollments_user_year_uq UNIQUE (user_id, academic_year_id),
  CONSTRAINT enrollment_section_matches_year_grade_fk
    FOREIGN KEY (class_section_id, academic_year_id, grade)
    REFERENCES public.class_sections(id, academic_year_id, grade)
);

CREATE TABLE IF NOT EXISTS public.teacher_class_assignments (
  teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_section_id UUID NOT NULL,
  academic_year_id UUID NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (teacher_id, class_section_id),
  CONSTRAINT teacher_assignment_section_matches_year_grade_fk
    FOREIGN KEY (class_section_id, academic_year_id, grade)
    REFERENCES public.class_sections(id, academic_year_id, grade)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_teacher_class_assignments_section
  ON public.teacher_class_assignments (class_section_id, teacher_id);

-- ============================================================================
-- TABLE 2: quizzes (Bộ đề / Chuyên đề luyện tập theo khối & môn)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quizzes (
  id TEXT PRIMARY KEY, -- Ví dụ: 'g1_toan_hk1_01'
  bank_id TEXT NOT NULL,
  version SMALLINT NOT NULL DEFAULT 1 CHECK (version >= 1),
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
CREATE UNIQUE INDEX IF NOT EXISTS idx_quizzes_bank_version
  ON public.quizzes (bank_id, version);

CREATE TABLE IF NOT EXISTS public.quiz_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL
    REFERENCES public.academic_years(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE RESTRICT,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  class_section_id UUID,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  available_from TIMESTAMPTZ,
  available_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT assignment_section_matches_year_grade_fk
    FOREIGN KEY (class_section_id, academic_year_id, grade)
    REFERENCES public.class_sections(id, academic_year_id, grade),
  CONSTRAINT assignment_period_chk CHECK (
    available_from IS NULL
    OR available_until IS NULL
    OR available_until > available_from
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_quiz_assignments_unique
  ON public.quiz_assignments (
    academic_year_id,
    quiz_id,
    grade,
    class_section_id
  ) NULLS NOT DISTINCT;

CREATE INDEX IF NOT EXISTS idx_quiz_assignments_lookup
  ON public.quiz_assignments (
    academic_year_id,
    grade,
    is_published,
    class_section_id
  );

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
  academic_year_id UUID REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  class_section_id UUID REFERENCES public.class_sections(id) ON DELETE RESTRICT,
  enrollment_id UUID
    REFERENCES public.student_enrollments(id) ON DELETE RESTRICT,
  submission_id UUID,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT score_lte_total_chk CHECK (score <= total_questions),
  CONSTRAINT wrong_ids_array_chk CHECK (jsonb_typeof(wrong_question_ids) = 'array')
);

ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS submission_id UUID;

CREATE INDEX IF NOT EXISTS idx_attempts_user_completed
  ON public.quiz_attempts (user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_user_subject
  ON public.quiz_attempts (user_id, grade, subject);
CREATE INDEX IF NOT EXISTS idx_attempts_quiz_id
  ON public.quiz_attempts (quiz_id);
CREATE INDEX IF NOT EXISTS idx_attempts_academic_year
  ON public.quiz_attempts (academic_year_id, user_id, completed_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_user_submission
  ON public.quiz_attempts (user_id, submission_id)
  WHERE submission_id IS NOT NULL;

-- ============================================================================
-- TABLE 4: quiz_tracking_sessions (Phiên làm bài đang diễn ra)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_tracking_sessions (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  progress_pct SMALLINT NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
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
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  message TEXT NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  dismissed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quiz_reminders_student
  ON public.quiz_reminders (student_id, dismissed_at, created_at DESC);

CREATE TABLE IF NOT EXISTS public.student_presence_sessions (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_taking_quiz BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (user_id, session_id)
);

CREATE INDEX IF NOT EXISTS idx_student_presence_active
  ON public.student_presence_sessions (user_id, last_seen_at DESC)
  WHERE is_active;

CREATE TABLE IF NOT EXISTS public.student_social_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message_body TEXT NOT NULL
    CHECK (char_length(btrim(message_body)) BETWEEN 1 AND 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT student_social_message_not_self CHECK (sender_user_id <> recipient_user_id),
  CONSTRAINT student_social_message_expiry CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_student_social_messages_pending
  ON public.student_social_messages (recipient_user_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.student_social_rate_limits (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  last_sent_at TIMESTAMPTZ NOT NULL
);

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
    '{"toan": true, "tieng-viet": true, "van-hoc": false, "tieng-anh": true, "am-nhac": true, "my-thuat": true, "dao-duc": true, "gdcd": false, "ai-digital": true, "lich-su": false, "dia-li": false, "vat-li": false, "hoa-hoc": false, "sinh-hoc": false, "cong-nghe": false, "ky-thuat": false, "giao-duc-the-chat": true, "hoat-dong-trai-nghiem": true, "kien-thuc-chung": true}'::jsonb,
    'Trạng thái bật/tắt từng môn ở Lớp 1'
  ),
  (
    'quiz_player_config',
    '{"show_timer": false, "allow_hint": true, "enable_tts": true, "min_password_length": 4}'::jsonb,
    'Cấu hình chế độ làm bài và độ dài mật khẩu tối thiểu'
  ),
  (
    'current_academic_year',
    '"2026-2027"'::jsonb,
    'Niên khóa đang hoạt động'
  )
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.academic_years (code, start_date, end_date, is_current)
VALUES ('2026-2027', '2026-09-01', '2027-06-30', TRUE)
ON CONFLICT (code) DO UPDATE SET is_current = TRUE;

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

DROP TRIGGER IF EXISTS trg_academic_years_updated_at ON public.academic_years;
CREATE TRIGGER trg_academic_years_updated_at
BEFORE UPDATE ON public.academic_years
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_class_sections_updated_at ON public.class_sections;
CREATE TRIGGER trg_class_sections_updated_at
BEFORE UPDATE ON public.class_sections
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_quiz_assignments_updated_at ON public.quiz_assignments;
CREATE TRIGGER trg_quiz_assignments_updated_at
BEFORE UPDATE ON public.quiz_assignments
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- Lưu kết quả, sao và tiến độ trong cùng một transaction.
DROP FUNCTION IF EXISTS public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB, UUID, UUID, UUID
);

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
  p_answers_snapshot JSONB,
  p_academic_year_id UUID,
  p_class_section_id UUID,
  p_enrollment_id UUID,
  p_submission_id UUID DEFAULT NULL
)
RETURNS SETOF public.quiz_attempts
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_attempt public.quiz_attempts;
  v_is_first_completion BOOLEAN;
  v_weak_question_ids JSONB;
BEGIN
  IF p_user_id IS NULL
    OR p_quiz_id IS NULL
    OR p_total_questions <= 0
    OR p_score < 0
    OR p_score > p_total_questions
    OR p_accuracy_pct < 0
    OR p_accuracy_pct > 100
    OR p_stars_earned < 0
    OR p_stars_earned > 3
    OR p_duration_seconds < 0
    OR jsonb_typeof(p_wrong_question_ids) <> 'array'
    OR (p_answers_snapshot IS NOT NULL AND jsonb_typeof(p_answers_snapshot) <> 'object')
    OR (
      (p_academic_year_id IS NULL OR p_class_section_id IS NULL OR p_enrollment_id IS NULL)
      AND NOT (
        p_academic_year_id IS NULL
        AND p_class_section_id IS NULL
        AND p_enrollment_id IS NULL
      )
    )
  THEN
    RAISE EXCEPTION 'Invalid quiz attempt data';
  END IF;

  PERFORM 1
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF p_submission_id IS NOT NULL THEN
    SELECT *
    INTO v_attempt
    FROM public.quiz_attempts
    WHERE user_id = p_user_id
      AND submission_id = p_submission_id;

    IF FOUND THEN
      IF v_attempt.quiz_id <> p_quiz_id THEN
        RAISE EXCEPTION 'Submission ID already used for a different quiz';
      END IF;
      RETURN NEXT v_attempt;
      RETURN;
    END IF;
  END IF;

  IF p_academic_year_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.student_enrollments enrollment
      JOIN public.class_sections section
        ON section.id = enrollment.class_section_id
      JOIN public.quizzes quiz ON quiz.id = p_quiz_id
      WHERE enrollment.id = p_enrollment_id
        AND enrollment.user_id = p_user_id
        AND enrollment.academic_year_id = p_academic_year_id
        AND enrollment.class_section_id = p_class_section_id
        AND enrollment.grade = p_grade
        AND section.academic_year_id = p_academic_year_id
        AND section.grade = p_grade
        AND quiz.grade = p_grade
        AND quiz.subject = p_subject
        AND quiz.is_published
    ) THEN
      RAISE EXCEPTION 'Enrollment or published quiz is not valid';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.quiz_assignments assignment
      WHERE assignment.academic_year_id = p_academic_year_id
        AND assignment.quiz_id = p_quiz_id
        AND assignment.grade = p_grade
        AND assignment.is_published
        AND (
          assignment.class_section_id IS NULL
          OR assignment.class_section_id = p_class_section_id
        )
        AND (assignment.available_from IS NULL OR assignment.available_from <= NOW())
        AND (assignment.available_until IS NULL OR assignment.available_until >= NOW())
    ) THEN
      RAISE EXCEPTION 'Quiz is not assigned to this academic year';
    END IF;
  ELSE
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
  END IF;

  SELECT NOT EXISTS (
    SELECT 1
    FROM public.quiz_attempts
    WHERE user_id = p_user_id AND quiz_id = p_quiz_id
  ) INTO v_is_first_completion;

  INSERT INTO public.quiz_attempts (
    user_id, quiz_id, grade, subject, score, total_questions,
    accuracy_pct, stars_earned, duration_seconds, wrong_question_ids,
    answers_snapshot, academic_year_id, class_section_id, enrollment_id,
    submission_id
  )
  VALUES (
    p_user_id, p_quiz_id, p_grade, p_subject, p_score, p_total_questions,
    p_accuracy_pct, p_stars_earned, p_duration_seconds, p_wrong_question_ids,
    p_answers_snapshot, p_academic_year_id, p_class_section_id, p_enrollment_id,
    p_submission_id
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
  INTEGER, JSONB, JSONB, UUID, UUID, UUID, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB, UUID, UUID, UUID, UUID
) TO service_role;

CREATE OR REPLACE FUNCTION public.record_quiz_attempt_batch(
  p_user_id UUID,
  p_attempts JSONB
)
RETURNS SETOF public.quiz_attempts
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_attempt JSONB;
BEGIN
  IF p_user_id IS NULL OR jsonb_typeof(p_attempts) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid quiz attempt batch';
  END IF;
  IF jsonb_array_length(p_attempts) = 0 THEN
    RAISE EXCEPTION 'Quiz attempt batch cannot be empty';
  END IF;

  FOR v_attempt IN
    SELECT value
    FROM jsonb_array_elements(p_attempts)
  LOOP
    IF jsonb_typeof(v_attempt) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Invalid quiz attempt batch item';
    END IF;
    IF jsonb_typeof(v_attempt->'submission_id') IS DISTINCT FROM 'string'
      OR btrim(v_attempt->>'submission_id') = ''
    THEN
      RAISE EXCEPTION 'Every quiz attempt batch item requires a submission ID';
    END IF;
    PERFORM (v_attempt->>'submission_id')::UUID;
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_attempts) AS item(value)
    GROUP BY (value->>'submission_id')::UUID
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate submission ID in quiz attempt batch';
  END IF;

  FOR v_attempt IN
    SELECT item.value
    FROM jsonb_array_elements(p_attempts) WITH ORDINALITY AS item(value, ordinal)
    ORDER BY item.ordinal
  LOOP
    RETURN QUERY
    SELECT *
    FROM public.record_quiz_attempt(
      p_user_id,
      v_attempt->>'quiz_id',
      (v_attempt->>'grade')::SMALLINT,
      v_attempt->>'subject',
      (v_attempt->>'score')::INTEGER,
      (v_attempt->>'total_questions')::INTEGER,
      (v_attempt->>'accuracy_pct')::NUMERIC,
      (v_attempt->>'stars_earned')::SMALLINT,
      (v_attempt->>'duration_seconds')::INTEGER,
      v_attempt->'wrong_question_ids',
      v_attempt->'answers_snapshot',
      (v_attempt->>'academic_year_id')::UUID,
      (v_attempt->>'class_section_id')::UUID,
      (v_attempt->>'enrollment_id')::UUID,
      (v_attempt->>'submission_id')::UUID
    );
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.record_quiz_attempt_batch(UUID, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt_batch(UUID, JSONB)
  TO service_role;

CREATE OR REPLACE FUNCTION public.create_student_with_enrollment(
  p_username TEXT,
  p_password_hash TEXT,
  p_full_name TEXT,
  p_avatar_icon TEXT,
  p_grade SMALLINT,
  p_class_name TEXT,
  p_academic_year_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_section_id UUID;
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.academic_years
    WHERE id = p_academic_year_id
  ) THEN
    RAISE EXCEPTION 'Academic year not found';
  END IF;

  INSERT INTO public.class_sections (
    academic_year_id,
    grade,
    class_name
  )
  VALUES (
    p_academic_year_id,
    p_grade,
    p_class_name
  )
  ON CONFLICT (academic_year_id, grade, class_name)
  DO UPDATE SET class_name = EXCLUDED.class_name
  RETURNING id INTO v_section_id;

  INSERT INTO public.users (
    username,
    password_hash,
    full_name,
    avatar_icon,
    grade,
    class_name,
    role,
    must_change_password
  )
  VALUES (
    p_username,
    p_password_hash,
    p_full_name,
    p_avatar_icon,
    p_grade,
    p_class_name,
    'student',
    TRUE
  )
  RETURNING id INTO v_user_id;

  INSERT INTO public.student_enrollments (
    user_id,
    academic_year_id,
    class_section_id,
    grade
  )
  VALUES (
    v_user_id,
    p_academic_year_id,
    v_section_id,
    p_grade
  );

  RETURN v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_student_with_enrollment(
  TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_student_with_enrollment(
  TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, UUID
) TO service_role;

CREATE OR REPLACE FUNCTION public.create_managed_user(
  p_username TEXT,
  p_password_hash TEXT,
  p_full_name TEXT,
  p_avatar_icon TEXT,
  p_role TEXT,
  p_class_section_id UUID DEFAULT NULL,
  p_teacher_class_section_ids UUID[] DEFAULT '{}'::UUID[]
)
RETURNS public.users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user public.users;
  v_section RECORD;
  v_section_id UUID;
  v_row_count INTEGER;
BEGIN
  IF p_role NOT IN ('student', 'teacher', 'admin')
    OR p_username IS NULL
    OR char_length(btrim(p_username)) NOT BETWEEN 3 AND 50
    OR p_password_hash IS NULL
    OR p_full_name IS NULL
    OR char_length(btrim(p_full_name)) NOT BETWEEN 2 AND 120
    OR p_avatar_icon IS NULL THEN
    RAISE EXCEPTION 'Invalid managed user data';
  END IF;

  IF p_role = 'student' AND p_class_section_id IS NULL THEN
    RAISE EXCEPTION 'Student class is required';
  END IF;
  IF p_role = 'teacher' AND (
    p_teacher_class_section_ids IS NULL
    OR cardinality(p_teacher_class_section_ids) = 0
  ) THEN
    RAISE EXCEPTION 'Teacher class assignment is required';
  END IF;
  IF p_role <> 'teacher' AND cardinality(
    COALESCE(p_teacher_class_section_ids, '{}'::UUID[])
  ) > 0 THEN
    RAISE EXCEPTION 'Unexpected teacher class assignments';
  END IF;

  IF p_role = 'student' THEN
    SELECT id, academic_year_id, grade, class_name
    INTO v_section
    FROM public.class_sections
    WHERE id = p_class_section_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Student class not found';
    END IF;
  ELSIF p_role = 'teacher' THEN
    IF cardinality(p_teacher_class_section_ids) <>
      cardinality(ARRAY(
        SELECT DISTINCT ids.section_id
        FROM unnest(p_teacher_class_section_ids) AS ids(section_id)
      )) THEN
      RAISE EXCEPTION 'Duplicate teacher class assignments';
    END IF;
  END IF;

  INSERT INTO public.users (
    username,
    password_hash,
    full_name,
    avatar_icon,
    grade,
    class_name,
    role,
    must_change_password
  )
  VALUES (
    lower(btrim(p_username)),
    p_password_hash,
    btrim(p_full_name),
    p_avatar_icon,
    CASE WHEN p_role = 'student' THEN v_section.grade ELSE 1 END,
    CASE WHEN p_role = 'student' THEN v_section.class_name ELSE '1A' END,
    p_role,
    TRUE
  )
  RETURNING * INTO v_user;

  IF p_role = 'student' THEN
    INSERT INTO public.student_enrollments (
      user_id,
      academic_year_id,
      class_section_id,
      grade
    )
    VALUES (
      v_user.id,
      v_section.academic_year_id,
      v_section.id,
      v_section.grade
    );
  ELSIF p_role = 'teacher' THEN
    FOREACH v_section_id IN ARRAY p_teacher_class_section_ids
    LOOP
      INSERT INTO public.teacher_class_assignments (
        teacher_id,
        class_section_id,
        academic_year_id,
        grade
      )
      SELECT v_user.id, section.id, section.academic_year_id, section.grade
      FROM public.class_sections AS section
      WHERE section.id = v_section_id;
      GET DIAGNOSTICS v_row_count = ROW_COUNT;
      IF v_row_count <> 1 THEN
        RAISE EXCEPTION 'Teacher class assignment not found';
      END IF;
    END LOOP;
  END IF;

  RETURN v_user;
END;
$$;

REVOKE ALL ON FUNCTION public.create_managed_user(
  TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID[]
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_managed_user(
  TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID[]
) TO service_role;

CREATE OR REPLACE FUNCTION public.delete_quiz_if_unused(p_quiz_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_quiz_id TEXT;
BEGIN
  SELECT quiz.id
  INTO v_quiz_id
  FROM public.quizzes AS quiz
  WHERE quiz.id = p_quiz_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'not_found';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.quiz_attempts AS attempt
    WHERE attempt.quiz_id = v_quiz_id
  ) THEN
    RETURN 'has_attempts';
  END IF;

  DELETE FROM public.quiz_assignments
  WHERE quiz_id = v_quiz_id;

  DELETE FROM public.quizzes
  WHERE id = v_quiz_id;

  RETURN 'deleted';
END;
$$;

REVOKE ALL ON FUNCTION public.delete_quiz_if_unused(TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_quiz_if_unused(TEXT)
  TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_student_social_message(
  p_sender_user_id UUID,
  p_recipient_user_id UUID,
  p_message_body TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_rate_limited_user UUID;
  v_pending_count BIGINT;
BEGIN
  IF p_sender_user_id = p_recipient_user_id
    OR p_message_body IS NULL
    OR pg_catalog.char_length(pg_catalog.btrim(p_message_body)) NOT BETWEEN 1 AND 200
  THEN
    RAISE EXCEPTION 'Invalid student social message';
  END IF;

  DELETE FROM public.student_social_messages
  WHERE expires_at <= v_now;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_recipient_user_id::TEXT, 0)
  );

  SELECT COUNT(*)
  INTO v_pending_count
  FROM public.student_social_messages
  WHERE recipient_user_id = p_recipient_user_id
    AND expires_at > v_now;

  IF v_pending_count >= 20 THEN
    RETURN 'queue_full';
  END IF;

  INSERT INTO public.student_social_rate_limits AS rate_limit (
    user_id,
    last_sent_at
  )
  VALUES (p_sender_user_id, v_now)
  ON CONFLICT (user_id) DO UPDATE
    SET last_sent_at = EXCLUDED.last_sent_at
    WHERE rate_limit.last_sent_at <= v_now - INTERVAL '3 seconds'
  RETURNING user_id INTO v_rate_limited_user;

  IF v_rate_limited_user IS NULL THEN
    RETURN 'rate_limited';
  END IF;

  INSERT INTO public.student_social_messages (
    sender_user_id,
    recipient_user_id,
    message_body,
    created_at,
    expires_at
  )
  VALUES (
    p_sender_user_id,
    p_recipient_user_id,
    pg_catalog.btrim(p_message_body),
    v_now,
    v_now + INTERVAL '15 minutes'
  );

  RETURN 'sent';
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  TO service_role;

CREATE OR REPLACE FUNCTION public.claim_student_social_messages(
  p_recipient_user_id UUID
)
RETURNS TABLE (
  id UUID,
  sender_user_id UUID,
  sender_full_name TEXT,
  sender_avatar_icon TEXT,
  message_body TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.student_presence_sessions AS presence
    WHERE presence.user_id = p_recipient_user_id
      AND presence.is_active
      AND presence.last_seen_at >= v_now - INTERVAL '45 seconds'
  ) THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.student_presence_sessions AS presence
    WHERE presence.user_id = p_recipient_user_id
      AND presence.is_active
      AND presence.is_taking_quiz
      AND presence.last_seen_at >= v_now - INTERVAL '45 seconds'
  ) THEN
    RETURN;
  END IF;

  DELETE FROM public.student_social_messages
  WHERE recipient_user_id = p_recipient_user_id
    AND expires_at <= v_now;

  RETURN QUERY
  WITH picked AS (
    SELECT message.id
    FROM public.student_social_messages AS message
    WHERE message.recipient_user_id = p_recipient_user_id
      AND message.expires_at > v_now
    ORDER BY message.created_at, message.id
    LIMIT 10
    FOR UPDATE SKIP LOCKED
  ),
  deleted AS (
    DELETE FROM public.student_social_messages AS message
    USING picked
    WHERE message.id = picked.id
    RETURNING
      message.id,
      message.sender_user_id,
      message.message_body,
      message.created_at
  )
  SELECT
    deleted.id,
    deleted.sender_user_id,
    sender.full_name,
    sender.avatar_icon,
    deleted.message_body,
    deleted.created_at
  FROM deleted
  JOIN public.users AS sender ON sender.id = deleted.sender_user_id
  ORDER BY deleted.created_at, deleted.id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_student_social_messages(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_social_messages(UUID)
  TO service_role;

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
ALTER TABLE public.student_presence_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_social_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_social_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subject_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_comment_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_class_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_assignments ENABLE ROW LEVEL SECURITY;

-- The API uses the Supabase secret key (service_role). RLS bypass does not
-- replace PostgreSQL object privileges, so grant the server role table access.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;