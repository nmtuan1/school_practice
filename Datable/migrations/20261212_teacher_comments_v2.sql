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

DO $$
BEGIN
  IF to_regclass('public.student_progress_comments') IS NOT NULL THEN
    EXECUTE $migration$
      INSERT INTO public.student_comment_messages (
        student_id, attempt_id, author_id, author_role, message, created_at
      )
      SELECT
        old_comment.student_id,
        NULL,
        old_comment.updated_by,
        CASE
          WHEN author.role IN ('admin', 'teacher') THEN author.role
          ELSE 'teacher'
        END,
        old_comment.comment,
        old_comment.updated_at
      FROM public.student_progress_comments AS old_comment
      LEFT JOIN public.users AS author ON author.id = old_comment.updated_by
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.student_comment_messages AS existing
        WHERE existing.student_id = old_comment.student_id
          AND existing.attempt_id IS NULL
          AND existing.message = old_comment.comment
          AND existing.created_at = old_comment.updated_at
      )
    $migration$;
  END IF;

  IF to_regclass('public.quiz_attempt_comments') IS NOT NULL THEN
    EXECUTE $migration$
      INSERT INTO public.student_comment_messages (
        student_id, attempt_id, author_id, author_role, message, created_at
      )
      SELECT
        old_comment.student_id,
        old_comment.attempt_id,
        old_comment.updated_by,
        CASE
          WHEN author.role IN ('admin', 'teacher') THEN author.role
          ELSE 'teacher'
        END,
        old_comment.comment,
        old_comment.updated_at
      FROM public.quiz_attempt_comments AS old_comment
      LEFT JOIN public.users AS author ON author.id = old_comment.updated_by
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.student_comment_messages AS existing
        WHERE existing.student_id = old_comment.student_id
          AND existing.attempt_id = old_comment.attempt_id
          AND existing.message = old_comment.comment
          AND existing.created_at = old_comment.updated_at
      )
    $migration$;
  END IF;
END;
$$;
