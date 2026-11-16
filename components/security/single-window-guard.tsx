'use client'
import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

// Signed-in areas may be open in only one window per browser. The first window
// claims a Web Lock and holds it until the page is closed or reloaded; any other
// window that opens a protected URL (for example a copied link) is redirected.
// Note: this is a browser-side guard. It stops casual copy/paste of a signed-in
// URL into a second window; it is not a server-side session limit.
const LOCK_NAME = 'aurelia-learn-active-window'
const PROTECTED_PREFIXES = ['/teacher', '/admin', '/student']
const RETRY_DELAYS_MS = [0, 300, 600, 1000] // a reload releases the old lock a moment late

let lockHeld = false

function tryClaimLock(): Promise<boolean> {
  return new Promise(resolve => {
    navigator.locks
      .request(LOCK_NAME, { ifAvailable: true }, lock => {
        if (!lock) {
          resolve(false)
          return undefined
        }
        lockHeld = true
        resolve(true)
        // Never resolves: the lock is held until this document goes away.
        return new Promise<void>(() => {})
      })
      .catch(() => resolve(true)) // fail open if the Locks API errors
  })
}

export function SingleWindowGuard() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    const isProtected = PROTECTED_PREFIXES.some(
      prefix => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
    if (!isProtected || lockHeld) return
    if (typeof navigator === 'undefined' || !('locks' in navigator)) return // unsupported browser

    let cancelled = false
    ;(async () => {
      for (const delay of RETRY_DELAYS_MS) {
        if (delay) await new Promise(r => setTimeout(r, delay))
        if (cancelled) return
        if (await tryClaimLock()) return
      }
      if (!cancelled) router.replace('/auth/access-denied?reason=another-window')
    })()

    return () => { cancelled = true }
  }, [pathname, router])

  return null
}
