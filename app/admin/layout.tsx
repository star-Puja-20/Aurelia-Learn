import { redirect } from 'next/navigation'
import Link from 'next/link'
import { LayoutDashboard, Users, Settings, FileText, BarChart3, Star, LogOut, BookOpen } from 'lucide-react'
import { getAuthenticatedAdmin } from '@/lib/server-auth'

const NAV = [
  { label: 'Dashboard',  href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Teachers',   href: '/admin/teachers',  icon: Users },
  { label: 'Teacher workspace', href: '/teacher/dashboard', icon: BookOpen },
  { label: 'Analytics',  href: '/admin/analytics', icon: BarChart3 },
  { label: 'Audit Logs', href: '/admin/audit-logs',icon: FileText },
  { label: 'Settings',   href: '/admin/settings',  icon: Settings },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAuthenticatedAdmin()
  if (!admin) {
    redirect('/auth/login')
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="hidden lg:flex flex-col w-56 bg-navy-800 h-screen flex-shrink-0">
        <div className="flex items-center gap-2 px-5 py-5 border-b border-white/10">
          <div className="w-8 h-8 bg-sky-400 rounded-lg flex items-center justify-center">
            <Star className="h-4 w-4 text-white fill-white" />
          </div>
          <span className="font-display text-white text-lg">Admin</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map(item => {
            const Icon = item.icon
            return (
              <Link key={item.href} href={item.href}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/70 hover:bg-white/10 hover:text-white text-sm font-semibold transition-colors">
                <Icon className="h-4 w-4" /> {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="px-3 py-4 border-t border-white/10">
          <form action="/auth/signout" method="post">
            <button className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/60 hover:text-white w-full text-sm font-semibold transition-colors">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="lg:hidden fixed top-0 inset-x-0 z-20 bg-navy-800 text-white shadow-md">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="font-display text-lg">Admin</span>
          <form action="/auth/signout" method="post">
            <button type="submit" className="text-white/80 hover:text-white text-sm font-semibold">Sign out</button>
          </form>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3" aria-label="Admin navigation">
          {NAV.map(item => {
            const Icon = item.icon
            return <Link key={item.href} href={item.href}
              className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg bg-white/10 text-white/80 hover:text-white text-xs font-semibold">
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </Link>
          })}
        </nav>
      </div>
      <main className="flex-1 overflow-y-auto pt-24 lg:pt-0">{children}</main>
    </div>
  )
}
