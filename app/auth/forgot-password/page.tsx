import Link from 'next/link'
import { Star } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

export const metadata = { title: 'Reset your password' }

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-cream-100 to-mint-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-sky-500 rounded-2xl shadow-lg mb-4">
            <Star className="h-8 w-8 text-white fill-white" />
          </div>
          <h1 className="font-display text-2xl text-navy-800">Reset your password</h1>
        </div>
        <Card>
          <CardContent className="p-8 space-y-4 text-center">
            <p className="font-semibold text-navy-800">Ask your administrator</p>
            <p className="text-gray-500 text-sm">
              Accounts sign in with a username, so there is no email or phone to send a reset link to.
              Your administrator can set a new password for you from the Teachers page in the admin area.
              Once you have it, sign in and keep it somewhere safe.
            </p>
            <Link href="/auth/login" className="block text-sky-500 font-semibold text-sm hover:underline">
              Back to sign in
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
