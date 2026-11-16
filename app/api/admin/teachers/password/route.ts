import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getAuthenticatedAdmin } from '@/lib/server-auth'
import { allowRequest } from '@/lib/rate-limit'
import { isUuid } from '@/lib/validation'

// Administrator sets a new password for a teacher who has forgotten theirs.
export async function PATCH(request: NextRequest) {
  try {
    const admin = await getAuthenticatedAdmin()
    if (!admin) return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    if (!allowRequest(`admin-password:${admin.id}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    const { userId, password } = body ?? {}
    if (!isUuid(userId) || typeof password !== 'string' || password.length < 8 || password.length > 72) {
      return NextResponse.json({ error: 'Choose a password between 8 and 72 characters.' }, { status: 400 })
    }

    const client = createAdminClient()
    const { data: target, error: targetError } = await client
      .from('profiles')
      .select('id, role')
      .eq('id', userId)
      .maybeSingle()
    if (targetError) throw targetError
    if (!target) return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    if (target.role !== 'teacher') {
      return NextResponse.json({ error: 'Only teacher passwords can be reset here.' }, { status: 400 })
    }

    const { error } = await client.auth.admin.updateUserById(userId, { password })
    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[Admin password reset]', error)
    return NextResponse.json({ error: 'Unable to reset the password' }, { status: 500 })
  }
}
