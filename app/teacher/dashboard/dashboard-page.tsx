'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Users, BookOpen, TrendingUp, Clock, UserPlus, BarChart3, Play, ChevronRight, Brain } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { LevelBadge } from '@/components/ui/badge'
import { StudentAvatar } from '@/components/ui/avatar'
import { DashboardAssistant } from './dashboard-assistant'
import { formatDate } from '@/lib/utils'
import type { DBSession, DBStudent } from '@/lib/types'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const STAT_CARDS = [
  { label: 'Total Students',     icon: Users,      colorClass: 'text-sky-500',  bg: 'bg-sky-50',  key: 'totalStudents'    as const },
  { label: 'Sessions This Week', icon: BookOpen,   colorClass: 'text-mint-600', bg: 'bg-mint-50', key: 'sessionsThisWeek' as const },
  { label: 'Active Now',         icon: Clock,      colorClass: 'text-gold-600', bg: 'bg-gold-50', key: 'activeSessions'   as const },
  { label: 'Completed Sessions', icon: TrendingUp, colorClass: 'text-navy-700', bg: 'bg-navy-50', key: 'completedSessions' as const },
]

const ACTION_CARDS = [
  {
    title: 'Add a Child',
    description: 'Enrol a new student and set their starting level',
    emoji: '🌟',
    href: '/teacher/students/new',
    from: 'from-sky-400',
    to: 'to-sky-600',
  },
  {
    title: 'View Progress',
    description: 'See how each student is growing across all levels',
    emoji: '📈',
    href: '/teacher/progress',
    from: 'from-mint-400',
    to: 'to-mint-600',
  },
  {
    title: 'Start Session',
    description: 'Begin a lesson with an AI-generated plan',
    emoji: '🚀',
    href: '/teacher/sessions',
    from: 'from-coral-400',
    to: 'to-coral-600',
  },
]

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
const fadeUp  = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } }

export default function DashboardPage() {
  const [students, setStudents] = useState<DBStudent[]>([])
  const [sessions, setSessions] = useState<DBSession[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/students').then(response => response.ok ? response.json() : { students: [] }),
      fetch('/api/sessions').then(response => response.ok ? response.json() : { sessions: [] }),
    ])
      .then(([studentData, sessionData]) => {
        setStudents(studentData.students ?? [])
        setSessions(sessionData.sessions ?? [])
      })
      .catch(() => { setStudents([]); setSessions([]) })
      .finally(() => setLoaded(true))
  }, [])

  const activeStudents = students.filter(s => s.is_active)
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const stats = {
    totalStudents: activeStudents.length,
    sessionsThisWeek: sessions.filter(s => new Date(s.created_at).getTime() >= weekAgo && s.status !== 'cancelled').length,
    activeSessions: sessions.filter(s => s.status === 'active').length,
    completedSessions: sessions.filter(s => s.status === 'completed').length,
  }
  const lastSessionByStudent = new Map<string, string>()
  for (const session of sessions) {
    if (!lastSessionByStudent.has(session.student_id)) lastSessionByStudent.set(session.student_id, session.created_at)
  }
  const studentCards = activeStudents.slice(0, 5)
  const studentsById = new Map(students.map(s => [s.id, s]))
  const recentSessions = sessions.filter(s => s.status === 'completed').slice(0, 5)

  const showGuide = loaded && students.length === 0

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="font-display text-3xl text-navy-800">{getGreeting()}! 👋</h1>
        <p className="text-gray-500 mt-1">Here&apos;s what&apos;s happening with your students today.</p>
      </motion.div>

      {showGuide && (
        <Card className="mb-8 border-sky-100 bg-sky-50/50">
          <CardContent className="p-6">
            <h2 className="font-display text-xl text-navy-800 mb-1">Welcome! Here is how to start</h2>
            <p className="text-sm text-gray-500 mb-4">It takes about two minutes to set up your first lesson.</p>
            <ol className="space-y-3 text-sm text-gray-700 mb-5">
              <li className="flex gap-3"><span className="font-bold text-sky-600">1.</span><span><strong>Add a student.</strong> A first name or nickname is enough. Please do not enter surnames, addresses or sensitive details.</span></li>
              <li className="flex gap-3"><span className="font-bold text-sky-600">2.</span><span><strong>Open the student and press Start practice.</strong> Do the activities together on screen: letters, words, sentences or a story.</span></li>
              <li className="flex gap-3"><span className="font-bold text-sky-600">3.</span><span><strong>Press End &amp; exit, then add a short note.</strong> The next volunteer will see what went well and what to try next.</span></li>
            </ol>
            <Link href="/teacher/students/new"><Button className="gap-2">Add your first student</Button></Link>
          </CardContent>
        </Card>
      )}

<<<<<<< HEAD
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.7fr)]">
        <DashboardAssistant students={students} />
        <div className="min-w-0 xl:order-1">
=======
>>>>>>> fa89f1ad3b52451f14d00582d1a07e9f67a9ea1e
      {/* Stats */}
      <motion.div variants={stagger} initial="hidden" animate="show"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {STAT_CARDS.map(s => {
          const Icon = s.icon
          const value = stats[s.key]
          return (
            <motion.div key={s.key} variants={fadeUp}>
              <Card className="hover:shadow-md transition-shadow">
                <CardContent className="p-5">
                  <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center mb-3`}>
                    <Icon className={`h-5 w-5 ${s.colorClass}`} />
                  </div>
                  <p className="font-display text-3xl text-navy-800">{loaded ? value : '–'}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </motion.div>

      {/* Action cards — visual heart */}
      <motion.div variants={stagger} initial="hidden" animate="show"
        className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        {ACTION_CARDS.map(card => (
          <motion.div key={card.title} variants={fadeUp}>
            <Link href={card.href} className="block group">
              <motion.div whileHover={{ y: -5, scale: 1.02 }} whileTap={{ scale: 0.97 }}
                className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${card.from} ${card.to} p-6 shadow-md text-white cursor-pointer transition-shadow hover:shadow-xl`}>
                <div className="absolute -right-3 -top-3 text-7xl opacity-20 select-none rotate-12">{card.emoji}</div>
                <div className="relative z-10">
                  <div className="text-3xl mb-3">{card.emoji}</div>
                  <h3 className="font-display text-xl mb-1">{card.title}</h3>
                  <p className="text-white/80 text-sm leading-relaxed">{card.description}</p>
                  <div className="flex items-center gap-1 mt-4 text-sm font-semibold text-white/90 group-hover:text-white">
                    Get started <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </motion.div>
            </Link>
          </motion.div>
        ))}
      </motion.div>

      {/* AI Centre promo */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
        className="mb-8">
        <Link href="/teacher/ai-centre">
          <div className="bg-gradient-to-r from-navy-800 to-navy-700 rounded-2xl p-5 flex items-center justify-between hover:from-navy-700 hover:to-navy-600 transition-colors group cursor-pointer">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-sky-400/20 rounded-xl flex items-center justify-center">
                <Brain className="h-6 w-6 text-sky-300" />
              </div>
              <div>
                <p className="font-display text-white text-lg">AI Learning Centre</p>
                <p className="text-white/60 text-sm">Run listening &amp; speaking exercises with AI scoring</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-white/40 group-hover:text-white/80 group-hover:translate-x-1 transition-all flex-shrink-0" />
          </div>
        </Link>
      </motion.div>

      {/* Students + sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle>My Students</CardTitle>
                <Link href="/teacher/students">
                  <Button variant="ghost" size="sm" className="text-sky-500 gap-1">View all <ChevronRight className="h-3 w-3" /></Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loaded && studentCards.length === 0 && (
                <p className="px-6 py-8 text-center text-sm text-gray-400">No students yet. Add your first child to get started.</p>
              )}
              {studentCards.map(s => (
                <Link key={s.id} href={`/teacher/students/${s.id}`} className="block">
                  <div className="flex items-center gap-3 px-6 py-3 hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0">
                    <StudentAvatar emoji={s.avatar_emoji} color={s.avatar_color} name={s.full_name} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-navy-800 text-sm truncate">{s.full_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <LevelBadge level={s.current_level} />
                        <span className="text-xs text-gray-400">
                          {lastSessionByStudent.has(s.id) ? formatDate(lastSessionByStudent.get(s.id)!, 'relative') : 'No sessions'}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle>Recent Sessions</CardTitle>
                <Link href="/teacher/sessions">
                  <Button variant="ghost" size="sm" className="text-sky-500 gap-1">View all <ChevronRight className="h-3 w-3" /></Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loaded && recentSessions.length === 0 && (
                <p className="px-6 py-8 text-center text-sm text-gray-400">Completed sessions will appear here.</p>
              )}
              {recentSessions.map(session => {
                const student = studentsById.get(session.student_id)
                if (!student) return null
                return (
                  <Link key={session.id} href={`/teacher/students/${student.id}`} className="block">
                    <div className="flex items-center gap-3 px-6 py-3 hover:bg-gray-50 transition-colors border-b border-gray-50 last:border-0">
                      <StudentAvatar emoji={student.avatar_emoji} color={student.avatar_color} name={student.full_name} />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-navy-800 text-sm truncate">{student.full_name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <LevelBadge level={session.level} />
                          <span className="text-xs text-gray-400">{formatDate(session.ended_at ?? '', 'relative')}</span>
                        </div>
                      </div>
                      {session.quality_rating && (
                        <span className="text-sm text-gold-500 flex-shrink-0">{'★'.repeat(session.quality_rating)}</span>
                      )}
                    </div>
                  </Link>
                )
              })}
            </CardContent>
          </Card>
        </motion.div>
      </div>
        </div>
      </div>
    </div>
  )
}
