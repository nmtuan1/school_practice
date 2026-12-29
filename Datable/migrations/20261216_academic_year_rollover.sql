CREATE OR REPLACE FUNCTION public.rollover_student_enrollments(
  p_source_academic_year_id UUID,
  p_target_academic_year_id UUID,
  p_entries JSONB,
  p_update_user_grade BOOLEAN DEFAULT FALSE,
  p_set_target_current BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  enrollment_id UUID,
  user_id UUID,
  grade SMALLINT,
  class_section_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  entry JSONB;
  target_user_id UUID;
  target_grade SMALLINT;
  target_class_name TEXT;
  target_section_id UUID;
  target_enrollment_id UUID;
  target_year_code TEXT;
BEGIN
  IF p_source_academic_year_id = p_target_academic_year_id THEN
    RAISE EXCEPTION 'Niên khóa nguồn và đích phải khác nhau.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.academic_years
    WHERE id = p_source_academic_year_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.academic_years
    WHERE id = p_target_academic_year_id
  ) THEN
    RAISE EXCEPTION 'Niên khóa nguồn hoặc đích không tồn tại.';
  END IF;

  IF jsonb_typeof(p_entries) <> 'array'
    OR jsonb_array_length(p_entries) = 0 THEN
    RAISE EXCEPTION 'Danh sách ghi danh xác nhận không được rỗng.';
  END IF;

  FOR entry IN SELECT value FROM jsonb_array_elements(p_entries)
  LOOP
    BEGIN
      target_user_id := (entry->>'userId')::UUID;
      target_grade := (entry->>'grade')::SMALLINT;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'Dữ liệu ghi danh xác nhận không hợp lệ.';
    END;

    target_class_name := btrim(COALESCE(entry->>'className', ''));
    IF target_user_id IS NULL
      OR target_grade IS NULL
      OR target_grade < 1
      OR target_grade > 12
      OR char_length(target_class_name) < 1
      OR char_length(target_class_name) > 30 THEN
      RAISE EXCEPTION 'Dữ liệu ghi danh xác nhận không hợp lệ.';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.users
      WHERE id = target_user_id AND role = 'student'
    ) THEN
      RAISE EXCEPTION 'Không tìm thấy học sinh %.', target_user_id;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.student_enrollments
      WHERE user_id = target_user_id
        AND academic_year_id = p_source_academic_year_id
    ) THEN
      RAISE EXCEPTION 'Học sinh % chưa ghi danh ở niên khóa nguồn.', target_user_id;
    END IF;

    INSERT INTO public.class_sections (
      academic_year_id,
      grade,
      class_name
    )
    VALUES (
      p_target_academic_year_id,
      target_grade,
      target_class_name
    )
    ON CONFLICT (academic_year_id, grade, class_name)
    DO UPDATE SET updated_at = NOW()
    RETURNING id INTO target_section_id;

    INSERT INTO public.student_enrollments (
      user_id,
      academic_year_id,
      class_section_id,
      grade
    )
    VALUES (
      target_user_id,
      p_target_academic_year_id,
      target_section_id,
      target_grade
    )
    ON CONFLICT (user_id, academic_year_id)
    DO UPDATE SET
      class_section_id = EXCLUDED.class_section_id,
      grade = EXCLUDED.grade
    RETURNING id INTO target_enrollment_id;

    IF p_update_user_grade THEN
      UPDATE public.users
      SET
        grade = target_grade,
        class_name = target_class_name
      WHERE id = target_user_id AND role = 'student';
    END IF;

    enrollment_id := target_enrollment_id;
    user_id := target_user_id;
    grade := target_grade;
    class_section_id := target_section_id;
    RETURN NEXT;
  END LOOP;

  IF p_set_target_current THEN
    SELECT code INTO target_year_code
    FROM public.academic_years
    WHERE id = p_target_academic_year_id;

    UPDATE public.academic_years
    SET is_current = FALSE
    WHERE id <> p_target_academic_year_id
      AND is_current;

    UPDATE public.academic_years
    SET is_current = TRUE
    WHERE id = p_target_academic_year_id;

    INSERT INTO public.app_settings (key, value, description)
    VALUES (
      'current_academic_year',
      to_jsonb(target_year_code),
      'Niên khóa đang hoạt động'
    )
    ON CONFLICT (key)
    DO UPDATE SET value = EXCLUDED.value;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.rollover_student_enrollments(
  UUID,
  UUID,
  JSONB,
  BOOLEAN,
  BOOLEAN
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rollover_student_enrollments(
  UUID,
  UUID,
  JSONB,
  BOOLEAN,
  BOOLEAN
) TO service_role;
