import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAuthenticatedTeacherWorkspace } from '@/lib/server-auth'
import { allowRequest } from '@/lib/rate-limit'
import { isAvatarColor, isAvatarEmoji, isLevel, isUuid } from '@/lib/validation'

const STUDENT_COLUMNS = 'id, teacher_id, full_name, current_level, avatar_emoji, avatar_color, is_active, created_at, updated_at'
const MAX_STUDENTS_PER_TEACHER = 200

export async function GET() {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from('students')
      .select(STUDENT_COLUMNS)
      .eq('teacher_id', user.id)
      .order('created_at', { ascending: false })

    if (error) throw error
    return NextResponse.json({ students: data ?? [] })
  } catch (error) {
    console.error('[Students GET]', error)
    return NextResponse.json({ error: 'Unable to load students' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!allowRequest(`student-write:${user.id}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { fullName, level, avatarEmoji, avatarColor } = body ?? {}
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.length > 100 ||
      !isLevel(level) || !isAvatarEmoji(avatarEmoji) || !isAvatarColor(avatarColor)) {
      return NextResponse.json({ error: 'Missing student details' }, { status: 400 })
    }

    const supabase = await createServerClient()
    const { count, error: countError } = await supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('teacher_id', user.id)
    if (countError) throw countError
    if ((count ?? 0) >= MAX_STUDENTS_PER_TEACHER) {
      return NextResponse.json({ error: `You can have up to ${MAX_STUDENTS_PER_TEACHER} students.` }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: student, error } = await admin
      .from('students')
      .insert({
        teacher_id: user.id,
        full_name: fullName.trim(),
        current_level: level,
        pin: null,
        pin_hash: null,
        avatar_emoji: avatarEmoji,
        avatar_color: avatarColor,
      })
      .select(STUDENT_COLUMNS)
      .single()

    if (error) throw error
    return NextResponse.json({ student }, { status: 201 })
  } catch (error) {
    console.error('[Students POST]', error)
    return NextResponse.json({ error: 'Unable to add student' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!allowRequest(`student-write:${user.id}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { studentId, fullName, level, avatarEmoji, avatarColor, isActive } = body ?? {}
    if (!isUuid(studentId) ||
      (fullName !== undefined && (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.length > 100)) ||
      (level !== undefined && !isLevel(level)) ||
      (avatarEmoji !== undefined && !isAvatarEmoji(avatarEmoji)) ||
      (avatarColor !== undefined && !isAvatarColor(avatarColor)) ||
      (isActive !== undefined && typeof isActive !== 'boolean')) {
      return NextResponse.json({ error: 'Invalid student details' }, { status: 400 })
    }

    const updates: Record<string, string | boolean> = {}
    if (fullName !== undefined) updates.full_name = fullName.trim()
    if (level !== undefined) updates.current_level = level
    if (avatarEmoji !== undefined) updates.avatar_emoji = avatarEmoji
    if (avatarColor !== undefined) updates.avatar_color = avatarColor
    if (isActive !== undefined) updates.is_active = isActive

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No changes provided' }, { status: 400 })
    }

    const admin = createAdminClient()
    const { data: student, error } = await admin
      .from('students')
      .update(updates)
      .eq('id', studentId)
      .eq('teacher_id', user.id)
      .select(STUDENT_COLUMNS)
      .maybeSingle()

    if (error) throw error
    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    return NextResponse.json({ student })
  } catch (error) {
    console.error('[Students PATCH]', error)
    return NextResponse.json({ error: 'Unable to update student' }, { status: 500 })
  }
}

// Permanently deletes a student and, via cascade, their sessions, notes and practice results.
export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthenticatedTeacherWorkspace()
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    if (!allowRequest(`student-write:${user.id}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Please wait a moment.' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { studentId } = body ?? {}
    if (!isUuid(studentId)) return NextResponse.json({ error: 'Invalid student' }, { status: 400 })

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('students')
      .delete()
      .eq('id', studentId)
      .eq('teacher_id', user.id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) return NextResponse.json({ error: 'Student not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[Students DELETE]', error)
    return NextResponse.json({ error: 'Unable to delete student' }, { status: 500 })
  }
}
