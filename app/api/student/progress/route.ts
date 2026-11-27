import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStudentIdFromCookie } from '@/lib/student-session'
import { allowRequest } from '@/lib/rate-limit'
import { isUuid } from '@/lib/validation'
import { isSessionActive } from '@/lib/progress'
import { scoreExerciseSubmission } from '@/lib/server-scoring'

const GAME_IDS = ['alphabet', 'phonics', 'vocabulary', 'spelling', 'sentences', 'stories', 'listening', 'quiz', 'writing'] as const
const LEVEL_TO_GAME = {
  letter: new Set(['alphabet', 'phonics', 'listening']),
  word: new Set(['vocabulary', 'spelling']),
  sentence: new Set(['sentences', 'writing']),
  story: new Set(['stories']),
} as const

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const studentId = await getStudentIdFromCookie()
    if (!studentId) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
    if (!allowRequest(`student-progress:${studentId}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many submissions. Please wait a moment.' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { gameId, exerciseSetId, answers, sessionId, submissionId } = body ?? {}
    if (!GAME_IDS.includes(gameId) || !isUuid(sessionId) || !isUuid(submissionId) || typeof exerciseSetId !== 'string') {
      return NextResponse.json({ error: 'Invalid game result.' }, { status: 400 })
    }

    const scored = scoreExerciseSubmission(exerciseSetId, answers)
    if (!scored || !LEVEL_TO_GAME[scored.set.level as keyof typeof LEVEL_TO_GAME]?.has(gameId)) {
      return NextResponse.json({ error: 'Invalid exercise answers.' }, { status: 400 })
    }

    const admin = createAdminClient()
    const [{ data: student, error: studentError }, { data: session, error: sessionError }] = await Promise.all([
      admin.from('students').select('id, teacher_id, current_level, is_active').eq('id', studentId).maybeSingle(),
      admin.from('sessions').select('id, teacher_id, student_id, status, level, ai_plan, teacher_edits, quality_rating, started_at, ended_at, created_at').eq('id', sessionId).eq('student_id', studentId).maybeSingle(),
    ])
    if (studentError || sessionError) throw studentError ?? sessionError
    if (!student?.is_active) return NextResponse.json({ error: 'This learner profile is no longer active.' }, { status: 401 })
    if (!session || session.teacher_id !== student.teacher_id || !isSessionActive(session)) {
      return NextResponse.json({ error: 'This learning session is no longer active.' }, { status: 409 })
    }

    const { data: duplicate } = await admin.from('student_exercise_attempts')
      .select('id, correct_answers, total_questions, exercise_breakdown, created_at')
      .eq('id', submissionId).eq('student_id', studentId).maybeSingle()
    if (duplicate) return NextResponse.json({ attempt: duplicate, duplicate: true }, { status: 200 })

    const now = new Date()
    const { data: previousGame, error: gameReadError } = await admin.from('student_game_progress')
      .select('attempts, correct_answers, total_questions, best_accuracy')
      .eq('student_id', studentId).eq('game_id', gameId).maybeSingle()
    if (gameReadError) throw gameReadError

    const breakdown = [{ type: scored.set.id, correct: scored.correct, total: scored.total }]
    const { data: attempt, error: attemptError } = await admin.from('student_exercise_attempts').insert({
      id: submissionId, student_id: studentId, game_id: gameId,
      learning_level: scored.set.level, correct_answers: scored.correct,
      total_questions: scored.total, exercise_breakdown: breakdown,
      created_at: now.toISOString(),
    }).select('id, correct_answers, total_questions, exercise_breakdown, created_at').single()
    if (attemptError?.code === '23505') {
      const { data: existing } = await admin.from('student_exercise_attempts').select('id, correct_answers, total_questions, exercise_breakdown, created_at').eq('id', submissionId).eq('student_id', studentId).maybeSingle()
      if (existing) return NextResponse.json({ attempt: existing, duplicate: true }, { status: 200 })
    }
    if (attemptError) throw attemptError

    const nextAttempts = (previousGame?.attempts ?? 0) + 1
    const totalQuestions = (previousGame?.total_questions ?? 0) + scored.total
    const correctAnswers = (previousGame?.correct_answers ?? 0) + scored.correct
    const accuracy = Math.round((correctAnswers / totalQuestions) * 100)
    const { error: gameWriteError } = await admin.from('student_game_progress').upsert({
      student_id: studentId, game_id: gameId, attempts: nextAttempts,
      correct_answers: correctAnswers, total_questions: totalQuestions,
      best_accuracy: Math.max(previousGame?.best_accuracy ?? 0, scored.percentage),
      last_played_at: now.toISOString(),
    }, { onConflict: 'student_id,game_id' })
    if (gameWriteError) throw gameWriteError

    return NextResponse.json({
      attempt,
      score: { correct: scored.correct, total: scored.total, percentage: scored.percentage, stars: scored.stars, completed: scored.completed },
      gameProgress: { attempts: nextAttempts, accuracy, bestAccuracy: Math.max(previousGame?.best_accuracy ?? 0, scored.percentage) },
    }, { status: 201 })
  } catch (error) {
    console.error('[Student progress POST]', error)
    return NextResponse.json({ error: 'Unable to save your progress right now.' }, { status: 500 })
  }
}
