import Link from 'next/link'
import { Star } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-cream-100 to-mint-50 flex items-center justify-center p-6">
      <div className="w-full max-w-lg text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-sky-500 rounded-3xl shadow-lg mb-6">
          <Star className="h-10 w-10 text-white fill-white" />
        </div>
        <h1 className="font-display text-4xl text-navy-800 mb-3">Aurelia Learn</h1>
        <p className="text-gray-600 mb-2">
          A teacher-led English learning space for young children, from letters and words to sentences and stories.
        </p>
        <p className="text-gray-500 text-sm mb-8">
          Teachers keep their students, session notes and plans in one place and run short practice activities together.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/auth/login"><Button size="lg">Sign in</Button></Link>
          <Link href="/auth/register"><Button size="lg" variant="outline">Create a teacher account</Button></Link>
        </div>
      </div>
    </main>
  )
}
