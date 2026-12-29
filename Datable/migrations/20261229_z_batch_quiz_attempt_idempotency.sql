CREATE OR REPLACE FUNCTION public.record_quiz_attempt_batch(
  p_user_id UUID,
  p_attempts JSONB
)
RETURNS SETOF public.quiz_attempts
LANGUAGE plpgsql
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
