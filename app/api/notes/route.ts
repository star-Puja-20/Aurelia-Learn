import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { getAuthenticatedTeacherWorkspace } from '@/lib/server-auth'
import { allowRequest } from '@/lib/rate-limit'
import { isUuid } from '@/lib/validation'

const NOTE_COLUMNS = 'id, session_id, teacher_id, student_id, content, created_at, updated_at'
const MAX_NOTE_LENGTH = 4000

// Notes are private to the teacher who wrote them.
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

    const studentId = request.nextUrl.searchParams.get('studentId')
    if (!isUuid(studentId)) return NextResponse.json({ error: 'Invalid student' }, { status: 400 })

    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from('teacher_notes')
      .select(NOTE_COLUMNS)
      .eq('teacher_id', user.id)
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(500)
    if (error) throw error
    return NextResponse.json({ notes: data ?? [] })
  } catch (error) {
    console.error('[Notes GET]', error)
    return NextResponse.json({ error: 'Unable to load notes' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!allowRequest(`note-write:${user.id}`, 40, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { studentId, content, sessionId } = body ?? {}
    if (!isUuid(studentId) || typeof content !== 'string' || !content.trim() || content.length > MAX_NOTE_LENGTH ||
      (sessionId !== undefined && sessionId !== null && !isUuid(sessionId))) {
      return NextResponse.json({ error: 'Invalid note' }, { status: 400 })
    }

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
        .select('id')
        .eq('id', sessionId)
        .eq('teacher_id', user.id)
        .eq('student_id', studentId)
        .maybeSingle()
      if (!session) return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const { data: note, error } = await supabase
      .from('teacher_notes')
      .insert({
        teacher_id: user.id,
        student_id: studentId,
        session_id: sessionId ?? null,
        content: content.trim(),
      })
      .select(NOTE_COLUMNS)
      .single()
    if (error) throw error
    return NextResponse.json({ note }, { status: 201 })
  } catch (error) {
    console.error('[Notes POST]', error)
    return NextResponse.json({ error: 'Unable to save note' }, { status: 500 })
  }
}
