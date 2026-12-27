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

ALTER TABLE public.student_presence_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_social_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_social_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.student_presence_sessions,
  public.student_social_messages,
  public.student_social_rate_limits
FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.student_presence_sessions,
  public.student_social_messages,
  public.student_social_rate_limits
TO service_role;

REVOKE ALL ON FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_student_social_message(UUID, UUID, TEXT)
  TO service_role;

REVOKE ALL ON FUNCTION public.claim_student_social_messages(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_student_social_messages(UUID)
  TO service_role;
