import Link from 'next/link'
import { ShieldAlert } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Access denied' }

export default function AccessDeniedPage({
  searchParams,
}: {
  searchParams?: { reason?: string }
}) {
  const anotherWindow = searchParams?.reason === 'another-window'

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center">
        <div className="w-14 h-14 bg-coral-100 rounded-2xl mx-auto mb-4 flex items-center justify-center">
          <ShieldAlert className="h-7 w-7 text-coral-500" />
        </div>
        <h1 className="font-display text-2xl text-navy-800 mb-2">
          {anotherWindow ? 'Already open in another window' : 'Access denied'}
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          {anotherWindow
            ? 'Aurelia Learn is already open in another window or tab of this browser. Please use that window, or close it and try again.'
            : 'Your account does not have permission to view this page.'}
        </p>
        <div className="flex flex-col gap-2">
          {anotherWindow && (
            <a
              href="/teacher/dashboard"
              className="inline-flex justify-center rounded-xl bg-sky-500 text-white font-semibold px-4 py-2.5 text-sm hover:bg-sky-600 transition-colors"
            >
              Try again
            </a>
          )}
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="w-full inline-flex justify-center rounded-xl border border-gray-200 text-gray-600 font-semibold px-4 py-2.5 text-sm hover:bg-gray-50 transition-colors"
            >
              Sign out
            </button>
          </form>
          <Link href="/" className="text-xs text-gray-400 hover:text-gray-600 mt-2">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}
