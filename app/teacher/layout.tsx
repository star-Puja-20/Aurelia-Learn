import { redirect } from 'next/navigation'
import { TeacherSidebar } from '@/components/layout/teacher-sidebar'
import { LaunchSessionButton } from '@/components/layout/launch-session-button'
import { createClient } from '@/lib/supabase/server'
import { getAuthenticatedUser } from '@/lib/server-auth'

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')

  const supabase = await createClient()
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .maybeSingle()

  // Only teachers and administrators may use the teacher workspace.
  if (profile?.role !== 'teacher' && profile?.role !== 'administrator') {
    redirect('/auth/access-denied')
  }

  const teacherName = profile.full_name?.trim() || 'Teacher'
  const isAdministrator = profile.role === 'administrator'

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <TeacherSidebar teacherName={teacherName} isAdministrator={isAdministrator} />
      <main className="flex-1 overflow-y-auto lg:pt-0 pt-14">
        <div className="flex justify-end px-6 py-3 lg:px-8 bg-white border-b border-gray-100">
          <LaunchSessionButton />
        </div>
        {children}
      </main>
    </div>
  )
}
