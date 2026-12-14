-- Academic-year-aware class and quiz assignment model.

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

CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  academic_year_id UUID NOT NULL
    REFERENCES public.academic_years(id) ON DELETE CASCADE,
  class_section_id UUID NOT NULL
    REFERENCES public.class_sections(id) ON DELETE RESTRICT,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT student_enrollments_user_year_uq UNIQUE (user_id, academic_year_id),
  CONSTRAINT enrollment_section_matches_year_grade_fk
    FOREIGN KEY (class_section_id, academic_year_id, grade)
    REFERENCES public.class_sections(id, academic_year_id, grade)
);

CREATE TABLE IF NOT EXISTS public.quiz_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL
    REFERENCES public.academic_years(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES public.quizzes(id) ON DELETE RESTRICT,
  grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 12),
  class_section_id UUID
    REFERENCES public.class_sections(id) ON DELETE CASCADE,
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

ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS bank_id TEXT,
  ADD COLUMN IF NOT EXISTS version SMALLINT NOT NULL DEFAULT 1
    CHECK (version >= 1);

UPDATE public.quizzes
SET bank_id = id
WHERE bank_id IS NULL;

ALTER TABLE public.quizzes
  ALTER COLUMN bank_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_quizzes_bank_version
  ON public.quizzes (bank_id, version);

ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS academic_year_id UUID
    REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS class_section_id UUID
    REFERENCES public.class_sections(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS enrollment_id UUID
    REFERENCES public.student_enrollments(id) ON DELETE RESTRICT;

ALTER TABLE public.quiz_tracking_sessions
  ADD COLUMN IF NOT EXISTS progress_pct SMALLINT NOT NULL DEFAULT 0
    CHECK (progress_pct BETWEEN 0 AND 100);

CREATE INDEX IF NOT EXISTS idx_attempts_academic_year
  ON public.quiz_attempts (academic_year_id, user_id, completed_at DESC);

INSERT INTO public.academic_years (code, start_date, end_date, is_current)
VALUES ('2026-2027', '2026-09-01', '2027-06-30', TRUE)
ON CONFLICT (code) DO UPDATE
SET is_current = TRUE;

UPDATE public.academic_years
SET is_current = FALSE
WHERE code <> '2026-2027';

INSERT INTO public.app_settings (key, value, description)
VALUES (
  'current_academic_year',
  '"2026-2027"'::jsonb,
  'Niên khóa đang hoạt động'
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value;

INSERT INTO public.class_sections (academic_year_id, grade, class_name)
SELECT DISTINCT
  year.id,
  u.grade,
  u.class_name
FROM public.users u
CROSS JOIN public.academic_years year
WHERE u.role = 'student'
  AND year.code = '2026-2027'
ON CONFLICT (academic_year_id, grade, class_name) DO NOTHING;

INSERT INTO public.student_enrollments (
  user_id,
  academic_year_id,
  class_section_id,
  grade
)
SELECT
  u.id,
  year.id,
  section.id,
  u.grade
FROM public.users u
JOIN public.academic_years year ON year.code = '2026-2027'
JOIN public.class_sections section
  ON section.academic_year_id = year.id
 AND section.grade = u.grade
 AND section.class_name = u.class_name
WHERE u.role = 'student'
ON CONFLICT (user_id, academic_year_id) DO NOTHING;

UPDATE public.quiz_attempts attempt
SET
  academic_year_id = enrollment.academic_year_id,
  class_section_id = enrollment.class_section_id,
  enrollment_id = enrollment.id
FROM public.student_enrollments enrollment
JOIN public.academic_years year
  ON year.id = enrollment.academic_year_id
WHERE attempt.user_id = enrollment.user_id
  AND attempt.grade = enrollment.grade
  AND year.code = '2026-2027'
  AND attempt.academic_year_id IS NULL;

INSERT INTO public.quiz_assignments (
  academic_year_id,
  quiz_id,
  grade,
  class_section_id,
  is_published
)
SELECT
  year.id,
  quiz.id,
  quiz.grade,
  NULL,
  quiz.is_published
FROM public.quizzes quiz
CROSS JOIN public.academic_years year
WHERE year.code = '2026-2027'
ON CONFLICT DO NOTHING;

ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_assignments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.academic_years,
     public.class_sections,
     public.student_enrollments,
     public.quiz_assignments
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

DROP TRIGGER IF EXISTS trg_academic_years_updated_at
  ON public.academic_years;
CREATE TRIGGER trg_academic_years_updated_at
BEFORE UPDATE ON public.academic_years
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_class_sections_updated_at
  ON public.class_sections;
CREATE TRIGGER trg_class_sections_updated_at
BEFORE UPDATE ON public.class_sections
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_quiz_assignments_updated_at
  ON public.quiz_assignments;
CREATE TRIGGER trg_quiz_assignments_updated_at
BEFORE UPDATE ON public.quiz_assignments
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP FUNCTION IF EXISTS public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB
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
  p_enrollment_id UUID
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
    answers_snapshot, academic_year_id, class_section_id, enrollment_id
  )
  VALUES (
    p_user_id, p_quiz_id, p_grade, p_subject, p_score, p_total_questions,
    p_accuracy_pct, p_stars_earned, p_duration_seconds, p_wrong_question_ids,
    p_answers_snapshot, p_academic_year_id, p_class_section_id, p_enrollment_id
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
  INTEGER, JSONB, JSONB, UUID, UUID, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB, UUID, UUID, UUID
) TO service_role;
