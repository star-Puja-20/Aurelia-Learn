import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getAuthenticatedTeacherWorkspace } from '@/lib/server-auth'
import { allowRequest } from '@/lib/rate-limit'
import { isIsoDate, isLevel, isSessionStatus, isUuid } from '@/lib/validation'

const SESSION_COLUMNS = 'id, teacher_id, student_id, status, level, ai_plan, teacher_edits, quality_rating, started_at, ended_at, created_at'
const MAX_TEXT = 8000

function tooMany(userId: string) {
  return !allowRequest(`session-write:${userId}`, 60, 60_000)
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const studentId = request.nextUrl.searchParams.get('studentId')
    if (studentId && !isUuid(studentId)) {
      return NextResponse.json({ error: 'Invalid student' }, { status: 400 })
    }

    const supabase = await createServerClient()
    let query = supabase
      .from('sessions')
      .select(SESSION_COLUMNS)
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false })
      .limit(500)

    if (studentId) query = query.eq('student_id', studentId)

    const { data, error } = await query
    if (error) throw error
    return NextResponse.json({ sessions: data ?? [] })
  } catch (error) {
    console.error('[Sessions GET]', error)
    return NextResponse.json({ error: 'Unable to load sessions' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (tooMany(user.id)) return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })

    const body = await request.json().catch(() => null)
    const { studentId, level, status = 'planned', startedAt, endedAt, teacherEdits, aiPlan } = body ?? {}
    if (!isUuid(studentId) || !isLevel(level) || !isSessionStatus(status) ||
      (startedAt !== undefined && startedAt !== null && !isIsoDate(startedAt)) ||
      (endedAt !== undefined && endedAt !== null && !isIsoDate(endedAt)) ||
      (teacherEdits !== undefined && teacherEdits !== null && (typeof teacherEdits !== 'string' || teacherEdits.length > MAX_TEXT)) ||
      (aiPlan !== undefined && aiPlan !== null && (typeof aiPlan !== 'string' || aiPlan.length > MAX_TEXT))) {
      return NextResponse.json({ error: 'Missing session details' }, { status: 400 })
    }

    // User-scoped client: RLS also enforces that the student belongs to this teacher.
    const supabase = await createServerClient()
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('id', studentId)
      .eq('teacher_id', user.id)
      .maybeSingle()
    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 })

    const { data: session, error } = await supabase
      .from('sessions')
      .insert({
        teacher_id: user.id,
        student_id: studentId,
        status,
        level,
        ai_plan: typeof aiPlan === 'string' ? aiPlan : null,
        teacher_edits: typeof teacherEdits === 'string' ? teacherEdits : null,
        started_at: typeof startedAt === 'string' ? startedAt : null,
        ended_at: typeof endedAt === 'string' ? endedAt : null,
      })
      .select(SESSION_COLUMNS)
      .single()

    if (error) throw error
    return NextResponse.json({ session }, { status: 201 })
  } catch (error) {
    console.error('[Sessions POST]', error)
    return NextResponse.json({ error: 'Unable to save session' }, { status: 500 })
  }
}

// Complete / cancel a session, rate it, or save its plan and teacher edits.
export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (tooMany(user.id)) return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })

    const body = await request.json().catch(() => null)
    const { sessionId, status, qualityRating, aiPlan, teacherEdits } = body ?? {}
    if (!isUuid(sessionId) ||
      (status !== undefined && !isSessionStatus(status)) ||
      (qualityRating !== undefined && (!Number.isInteger(qualityRating) || qualityRating < 1 || qualityRating > 5)) ||
      (aiPlan !== undefined && aiPlan !== null && (typeof aiPlan !== 'string' || aiPlan.length > MAX_TEXT)) ||
      (teacherEdits !== undefined && teacherEdits !== null && (typeof teacherEdits !== 'string' || teacherEdits.length > MAX_TEXT))) {
      return NextResponse.json({ error: 'Invalid session details' }, { status: 400 })
    }

    const supabase = await createServerClient()
    const { data: existing, error: lookupError } = await supabase
      .from('sessions')
      .select('id, status')
      .eq('id', sessionId)
      .eq('teacher_id', user.id)
      .maybeSingle()
    if (lookupError) throw lookupError
    if (!existing) return NextResponse.json({ error: 'Session not found' }, { status: 404 })

    const nextStatus = status ?? existing.status
    if (qualityRating !== undefined && nextStatus !== 'completed') {
      return NextResponse.json({ error: 'Only completed sessions can be rated' }, { status: 400 })
    }

    const updates: Record<string, string | number | null> = {}
    if (status !== undefined) {
      updates.status = status
      if (status === 'active' && existing.status !== 'active') updates.started_at = new Date().toISOString()
      if (status === 'completed' || status === 'cancelled') updates.ended_at = new Date().toISOString()
    }
    if (qualityRating !== undefined) updates.quality_rating = qualityRating
    if (aiPlan !== undefined) updates.ai_plan = aiPlan
    if (teacherEdits !== undefined) updates.teacher_edits = teacherEdits
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No changes provided' }, { status: 400 })
    }

    const { data: session, error } = await supabase
      .from('sessions')
      .update(updates)
      .eq('id', sessionId)
      .eq('teacher_id', user.id)
      .select(SESSION_COLUMNS)
      .maybeSingle()
    if (error) throw error
    if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    return NextResponse.json({ session })
  } catch (error) {
    console.error('[Sessions PATCH]', error)
    return NextResponse.json({ error: 'Unable to update session' }, { status: 500 })
  }
}
