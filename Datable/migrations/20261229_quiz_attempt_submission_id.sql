ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS submission_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_user_submission
  ON public.quiz_attempts (user_id, submission_id)
  WHERE submission_id IS NOT NULL;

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
