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
