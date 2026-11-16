import { AVATAR_COLORS, AVATAR_EMOJIS } from '@/lib/constants'

export const LEARNING_LEVELS = ['letter', 'word', 'sentence', 'story', 'conversation'] as const
export const SESSION_STATUSES = ['planned', 'active', 'completed', 'cancelled'] as const

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function isLevel(value: unknown): value is (typeof LEARNING_LEVELS)[number] {
  return typeof value === 'string' && (LEARNING_LEVELS as readonly string[]).includes(value)
}

export function isSessionStatus(value: unknown): value is (typeof SESSION_STATUSES)[number] {
  return typeof value === 'string' && (SESSION_STATUSES as readonly string[]).includes(value)
}

export function isAvatarEmoji(value: unknown): value is string {
  return typeof value === 'string' && (value === '⭐' || (AVATAR_EMOJIS as readonly string[]).includes(value))
}

export function isAvatarColor(value: unknown): value is string {
  return typeof value === 'string' && (AVATAR_COLORS as readonly string[]).includes(value)
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value))
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown'
}
