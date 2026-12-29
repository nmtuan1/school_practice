ALTER FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB, UUID, UUID, UUID, UUID
) SET search_path = '';
REVOKE ALL ON FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB, UUID, UUID, UUID, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt(
  UUID, TEXT, SMALLINT, TEXT, INTEGER, INTEGER, NUMERIC, SMALLINT,
  INTEGER, JSONB, JSONB, UUID, UUID, UUID, UUID
) TO service_role;

ALTER FUNCTION public.record_quiz_attempt_batch(UUID, JSONB)
  SET search_path = '';
REVOKE ALL ON FUNCTION public.record_quiz_attempt_batch(UUID, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt_batch(UUID, JSONB)
  TO service_role;

ALTER FUNCTION public.create_student_with_enrollment(
  TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, UUID
) SET search_path = '';
REVOKE ALL ON FUNCTION public.create_student_with_enrollment(
  TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, UUID
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_student_with_enrollment(
  TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, UUID
) TO service_role;

ALTER FUNCTION public.create_managed_user(
  TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID[]
) SET search_path = '';
REVOKE ALL ON FUNCTION public.create_managed_user(
  TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID[]
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_managed_user(
  TEXT, TEXT, TEXT, TEXT, TEXT, UUID, UUID[]
) TO service_role;

ALTER FUNCTION public.delete_quiz_if_unused(TEXT)
  SET search_path = '';
REVOKE ALL ON FUNCTION public.delete_quiz_if_unused(TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_quiz_if_unused(TEXT)
  TO service_role;

ALTER FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  SET search_path = '';
REVOKE ALL ON FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  TO service_role;

ALTER FUNCTION public.claim_student_social_messages(UUID)
  SET search_path = '';
REVOKE ALL ON FUNCTION public.claim_student_social_messages(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_social_messages(UUID)
  TO service_role;

ALTER FUNCTION public.rollover_student_enrollments(
  UUID, UUID, JSONB, BOOLEAN, BOOLEAN
) SET search_path = '';
REVOKE ALL ON FUNCTION public.rollover_student_enrollments(
  UUID, UUID, JSONB, BOOLEAN, BOOLEAN
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rollover_student_enrollments(
  UUID, UUID, JSONB, BOOLEAN, BOOLEAN
) TO service_role;

DO $$
DECLARE
  target_function RECORD;
BEGIN
  FOR target_function IN
    SELECT
      proc.oid,
      proc.proconfig,
      proc.proacl,
      proc.proowner,
      proc.oid::regprocedure AS signature
    FROM pg_catalog.pg_proc AS proc
    JOIN pg_catalog.pg_namespace AS namespace
      ON namespace.oid = proc.pronamespace
    WHERE namespace.nspname = 'public'
      AND proc.oid IN (
        'public.record_quiz_attempt(uuid,text,smallint,text,integer,integer,numeric,smallint,integer,jsonb,jsonb,uuid,uuid,uuid,uuid)'::regprocedure,
        'public.record_quiz_attempt_batch(uuid,jsonb)'::regprocedure,
        'public.create_student_with_enrollment(text,text,text,text,smallint,text,uuid)'::regprocedure,
        'public.create_managed_user(text,text,text,text,text,uuid,uuid[])'::regprocedure,
        'public.delete_quiz_if_unused(text)'::regprocedure,
        'public.enqueue_student_social_message(uuid,uuid,text)'::regprocedure,
        'public.claim_student_social_messages(uuid)'::regprocedure,
        'public.rollover_student_enrollments(uuid,uuid,jsonb,boolean,boolean)'::regprocedure
      )
  LOOP
    IF NOT COALESCE(target_function.proconfig @> ARRAY['search_path=""'], FALSE) THEN
      RAISE EXCEPTION 'Unsafe or missing search_path for %', target_function.signature;
    END IF;

    IF pg_catalog.has_function_privilege('anon', target_function.oid, 'EXECUTE')
      OR pg_catalog.has_function_privilege('authenticated', target_function.oid, 'EXECUTE')
      OR EXISTS (
        SELECT 1
        FROM pg_catalog.aclexplode(
          COALESCE(
            target_function.proacl,
            pg_catalog.acldefault('f', target_function.proowner)
          )
        ) AS privilege
        WHERE privilege.grantee = 0
          AND privilege.privilege_type = 'EXECUTE'
      )
    THEN
      RAISE EXCEPTION 'Untrusted role can execute %', target_function.signature;
    END IF;

    IF NOT pg_catalog.has_function_privilege(
      'service_role',
      target_function.oid,
      'EXECUTE'
    ) THEN
      RAISE EXCEPTION 'service_role cannot execute %', target_function.signature;
    END IF;
  END LOOP;
END;
$$;
