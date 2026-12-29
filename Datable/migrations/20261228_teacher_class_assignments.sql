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

ALTER TABLE public.teacher_class_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.teacher_class_assignments
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.teacher_class_assignments
  TO service_role;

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
    IF cardinality(p_teacher_class_section_ids) <>
      cardinality(ARRAY(
        SELECT DISTINCT ids.section_id
        FROM unnest(p_teacher_class_section_ids) AS ids(section_id)
      )) THEN
      RAISE EXCEPTION 'Duplicate teacher class assignments';
    END IF;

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
