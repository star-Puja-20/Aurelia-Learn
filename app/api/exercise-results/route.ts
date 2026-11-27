import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getAuthenticatedTeacherWorkspace } from '@/lib/server-auth'
import { allowRequest } from '@/lib/rate-limit'
import { isUuid } from '@/lib/validation'
import { getStudentIdFromCookie } from '@/lib/student-session'
import { scoreExerciseSubmission } from '@/lib/server-scoring'
import { isSessionActive } from '@/lib/progress'

const RESULT_COLUMNS = 'id, teacher_id, student_id, session_id, activity, stars, completed_at'
const ACTIVITIES = ['letter', 'word', 'sentence', 'story']

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const cookieStudentId = await getStudentIdFromCookie()
    const studentId = cookieStudentId ?? request.nextUrl.searchParams.get('studentId')
    if (studentId && !isUuid(studentId)) return NextResponse.json({ error: 'Invalid student' }, { status: 400 })

    const supabase = await createServerClient()
    let query = supabase
      .from('exercise_results')
      .select(RESULT_COLUMNS)
      .eq('teacher_id', user.id)
      .order('completed_at', { ascending: false })
      .limit(1000)
    if (studentId) query = query.eq('student_id', studentId)

    const { data, error } = await query
    if (error) throw error
    return NextResponse.json({ results: data ?? [] })
  } catch (error) {
    console.error('[ExerciseResults GET]', error)
    return NextResponse.json({ error: 'Unable to load practice results' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!allowRequest(`exercise-write:${user.id}`, 120, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { studentId: suppliedStudentId, sessionId, activity, exerciseSetId, answers, submissionId } = body ?? {}
    const studentId = await getStudentIdFromCookie()
    if (!studentId || (suppliedStudentId !== undefined && suppliedStudentId !== studentId) ||
      !isUuid(studentId) || !isUuid(sessionId) || typeof activity !== 'string' || !ACTIVITIES.includes(activity) ||
      typeof exerciseSetId !== 'string' || !isUuid(submissionId)) {
      return NextResponse.json({ error: 'Invalid result' }, { status: 400 })
    }

    const scored = scoreExerciseSubmission(exerciseSetId, answers)
    if (!scored || scored.set.level !== activity) return NextResponse.json({ error: 'Invalid exercise answers' }, { status: 400 })

    const supabase = await createServerClient()
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', studentId)
      .eq('teacher_id', user.id)
      .maybeSingle()
    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 })

    if (sessionId) {
      const { data: session } = await supabase
        .from('sessions')
        .select('id, teacher_id, student_id, status, level, ai_plan, teacher_edits, quality_rating, started_at, ended_at, created_at')
        .eq('id', sessionId)
        .eq('teacher_id', user.id)
        .eq('student_id', studentId)
        .maybeSingle()
      if (!session || !isSessionActive(session)) return NextResponse.json({ error: 'Session is no longer active' }, { status: 409 })
    }

    const { data: duplicate } = await supabase.from('exercise_results').select(RESULT_COLUMNS)
      .eq('id', submissionId).eq('teacher_id', user.id).eq('student_id', studentId).maybeSingle()
    if (duplicate) return NextResponse.json({ result: duplicate, duplicate: true }, { status: 200 })

    const { data: result, error } = await supabase
      .from('exercise_results')
      .insert({ id: submissionId, teacher_id: user.id, student_id: studentId, session_id: sessionId, activity, stars: scored.stars })
      .select(RESULT_COLUMNS)
      .single()
    if (error?.code === '23505') {
      const { data: existing } = await supabase.from('exercise_results').select(RESULT_COLUMNS)
        .eq('id', submissionId).eq('teacher_id', user.id).eq('student_id', studentId).maybeSingle()
      if (existing) return NextResponse.json({ result: existing, duplicate: true }, { status: 200 })
    }
    if (error) throw error
    return NextResponse.json({ result }, { status: 201 })
  } catch (error) {
    console.error('[ExerciseResults POST]', error)
    return NextResponse.json({ error: 'Unable to save the result' }, { status: 500 })
  }
}
