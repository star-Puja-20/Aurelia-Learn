-- Records the result of each practice activity a student completes with their teacher.

CREATE TABLE IF NOT EXISTS public.exercise_results (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id   UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  session_id   UUID REFERENCES public.sessions(id) ON DELETE SET NULL,
  activity     TEXT NOT NULL CHECK (activity IN ('letter', 'word', 'sentence', 'story')),
  stars        INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 3),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercise_results_student ON public.exercise_results(student_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_exercise_results_teacher ON public.exercise_results(teacher_id);

ALTER TABLE public.exercise_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exercise_results_teacher" ON public.exercise_results;
CREATE POLICY "exercise_results_teacher" ON public.exercise_results FOR ALL
  USING (teacher_id = (SELECT auth.uid()))
  WITH CHECK (
    teacher_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = exercise_results.student_id
        AND s.teacher_id = (SELECT auth.uid())
    )
    AND (
      exercise_results.session_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.sessions se
        WHERE se.id = exercise_results.session_id
          AND se.teacher_id = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "exercise_results_admin" ON public.exercise_results;
CREATE POLICY "exercise_results_admin" ON public.exercise_results FOR SELECT
  USING (public.is_admin());
