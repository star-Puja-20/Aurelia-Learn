import { beforeEach, describe, expect, it } from 'vitest'
import { createStudentSessionToken, verifyStudentSessionToken } from '@/lib/student-session'

describe('learner session tokens', () => {
  beforeEach(() => {
    process.env.LEARNER_SESSION_SECRET = 'vitest-learner-secret'
  })

  it('accepts a valid token', () => {
    const expiry = Math.floor(Date.now() / 1000) + 600
    const token = createStudentSessionToken('student-1', expiry)
    expect(verifyStudentSessionToken(token)).toBe('student-1')
  })

  it('rejects tampering, expiry, malformed tokens, and missing tokens', () => {
    const expiry = Math.floor(Date.now() / 1000) + 600
    const token = createStudentSessionToken('student-1', expiry)
    expect(verifyStudentSessionToken(`${token}x`)).toBeNull()
    expect(verifyStudentSessionToken(createStudentSessionToken('student-1', Math.floor(Date.now() / 1000) - 1))).toBeNull()
    expect(verifyStudentSessionToken('not-a-token')).toBeNull()
    expect(verifyStudentSessionToken(undefined)).toBeNull()
  })
})
