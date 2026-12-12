CREATE TABLE IF NOT EXISTS public.student_progress_comments (
  student_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL CHECK (char_length(btrim(comment)) BETWEEN 1 AND 2000),
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.quiz_attempt_comments (
  attempt_id UUID PRIMARY KEY REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL CHECK (char_length(btrim(comment)) BETWEEN 1 AND 2000),
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempt_comments_student
  ON public.quiz_attempt_comments (student_id, updated_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.student_progress_comments, public.quiz_attempt_comments
  TO service_role;

DROP TRIGGER IF EXISTS trg_student_progress_comments_updated_at
  ON public.student_progress_comments;
CREATE TRIGGER trg_student_progress_comments_updated_at
BEFORE UPDATE ON public.student_progress_comments
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_quiz_attempt_comments_updated_at
  ON public.quiz_attempt_comments;
CREATE TRIGGER trg_quiz_attempt_comments_updated_at
BEFORE UPDATE ON public.quiz_attempt_comments
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.student_progress_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempt_comments ENABLE ROW LEVEL SECURITY;
