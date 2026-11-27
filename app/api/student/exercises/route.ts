import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStudentIdFromCookie } from '@/lib/student-session'
import { getExerciseSet } from '@/lib/server-scoring'

export async function GET(request: NextRequest) {
  const studentId = await getStudentIdFromCookie()
  if (!studentId) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
  const { data: student } = await createAdminClient().from('students').select('id').eq('id', studentId).eq('is_active', true).maybeSingle()
  if (!student) return NextResponse.json({ error: 'This learner profile is no longer active.' }, { status: 401 })

  const set = getExerciseSet(request.nextUrl.searchParams.get('setId') ?? '')
  if (!set) return NextResponse.json({ error: 'Exercise not found.' }, { status: 404 })

  // Answer keys are deliberately omitted from the browser response.
  const items = set.items.map(item => {
    if (item.kind === 'choice') return { kind: item.kind, prompt: item.prompt, display: item.display, passage: item.passage, say: item.say, hearOnly: item.hearOnly, options: item.options }
    if (item.kind === 'type') return { kind: item.kind, prompt: item.prompt, display: item.display, passage: item.passage, say: item.say, hearOnly: item.hearOnly, caseSensitive: item.caseSensitive, hint: item.hint }
    return { kind: item.kind, prompt: item.prompt, display: item.display, passage: item.passage, say: item.say, hearOnly: item.hearOnly, parts: item.parts }
  })
  return NextResponse.json({ set: { id: set.id, level: set.level, skill: set.skill, title: set.title, emoji: set.emoji, items } })
}
