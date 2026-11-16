-- Enforce, at the database level, that sessions and notes can only point at
-- students (and sessions) owned by the signed-in teacher.
-- Before this, RLS only checked teacher_id, so a teacher with their own token
-- could attach rows to another teacher's student_id.

DROP POLICY IF EXISTS "sessions_teacher" ON public.sessions;
CREATE POLICY "sessions_teacher" ON public.sessions FOR ALL
  USING (teacher_id = (SELECT auth.uid()))
  WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = sessions.student_id
        AND s.teacher_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "notes_teacher" ON public.teacher_notes;
CREATE POLICY "notes_teacher" ON public.teacher_notes FOR ALL
  USING (teacher_id = (SELECT auth.uid()))
  WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = teacher_notes.student_id
        AND s.teacher_id = (SELECT auth.uid())
    )
    AND (
      teacher_notes.session_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.sessions se
        WHERE se.id = teacher_notes.session_id
          AND se.teacher_id = (SELECT auth.uid())
      )
    )
  );
