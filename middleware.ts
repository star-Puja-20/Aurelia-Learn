import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

// Routes that require authentication
const PROTECTED_PREFIXES = ['/teacher', '/admin', '/student']
const AUTH_ROUTES = ['/auth/login', '/auth/register', '/auth/forgot-password']

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // CSRF defence: state-changing requests must come from this site's own origin.
  if (UNSAFE_METHODS.has(request.method)) {
    const origin = request.headers.get('origin')
    if (origin) {
      let sameOrigin = false
      try {
        sameOrigin = new URL(origin).host === request.nextUrl.host
      } catch {
        sameOrigin = false
      }
      if (!sameOrigin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }
  }

  const supabaseConfigured = [
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ].every(value => value && !value.startsWith('your_'))

  // Without Supabase credentials nobody can be authenticated (fail closed).
  const { supabaseResponse, user } = supabaseConfigured
    ? await updateSession(request)
    : { supabaseResponse: NextResponse.next(), user: null }

  const isAuthenticated = !!user

  const isProtectedRoute = PROTECTED_PREFIXES.some(
    prefix => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
  const isAuthRoute = AUTH_ROUTES.some(r => pathname.startsWith(r))

  // Not logged in → redirect to login
  if (isProtectedRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL('/auth/login', request.url))
  }

  // Logged in → redirect away from auth pages (role-based landing is handled by the layouts)
  if (isAuthRoute && isAuthenticated) {
    return NextResponse.redirect(new URL('/teacher/dashboard', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
