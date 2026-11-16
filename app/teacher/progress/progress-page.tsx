'use client'
import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent } from '@/components/ui/card'
import { LevelBadge } from '@/components/ui/badge'
import { StudentAvatar } from '@/components/ui/avatar'
import { formatDate } from '@/lib/utils'
import type { DBExerciseResult, DBSession, DBStudent } from '@/lib/types'
import { LEVEL_CONFIG, LEVELS_ORDERED } from '@/lib/constants'

export default function ProgressPage() {
  const [allStudents, setAllStudents] = useState<DBStudent[]>([])
  const [sessions, setSessions] = useState<DBSession[]>([])
  const [results, setResults] = useState<DBExerciseResult[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/students').then(response => response.ok ? response.json() : { students: [] }),
      fetch('/api/sessions').then(response => response.ok ? response.json() : { sessions: [] }),
      fetch('/api/exercise-results').then(response => response.ok ? response.json() : { results: [] }),
    ])
      .then(([studentData, sessionData, resultData]) => {
        setAllStudents(studentData.students ?? [])
        setSessions(sessionData.sessions ?? [])
        setResults(resultData.results ?? [])
      })
      .catch(() => { setAllStudents([]); setSessions([]); setResults([]) })
      .finally(() => setLoaded(true))
  }, [])

  const students = allStudents.filter(s => s.is_active).map(s => {
    const own = sessions.filter(session => session.student_id === s.id)
    const completed = own.filter(session => session.status === 'completed')
    const rated = completed.filter(session => session.quality_rating)
    const practice = results.filter(result => result.student_id === s.id)
    return {
      ...s,
      practiceCount: practice.length,
      avgStars: practice.length ? practice.reduce((sum, result) => sum + result.stars, 0) / practice.length : null,
      completedCount: completed.length,
      lastSession: own[0]?.created_at ?? null,
      avgRating: rated.length ? rated.reduce((sum, session) => sum + (session.quality_rating ?? 0), 0) / rated.length : null,
    }
  })

  // Count students per level
  const byLevel = LEVELS_ORDERED.map(l => ({
    level: l,
    count: students.filter(s => s.current_level === l).length,
    config: LEVEL_CONFIG[l],
  }))

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto">
      <h1 className="font-display text-3xl text-navy-800 mb-2">Class Progress</h1>
      <p className="text-gray-500 text-sm mb-8">{students.length} active students</p>

      {/* Level distribution */}
      <div className="grid grid-cols-5 gap-3 mb-8">
        {byLevel.map(({ level, count, config }) => (
          <Card key={level} className="text-center">
            <CardContent className="p-4">
              <div className="text-2xl mb-1">{config.icon}</div>
              <p className="font-display text-2xl text-navy-800">{count}</p>
              <p className="text-xs text-gray-500 capitalize">{level}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Student rows */}
      <div className="space-y-3">
        {loaded && students.length === 0 && (
          <p className="py-10 text-center text-sm text-gray-400">No active students yet.</p>
        )}
        {students.map((student, i) => (
          <motion.div
            key={student.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card>
              <CardContent className="p-4 flex items-center gap-4">
                <StudentAvatar emoji={student.avatar_emoji} color={student.avatar_color} name={student.full_name} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-navy-800 text-sm">{student.full_name}</p>
                    <LevelBadge level={student.current_level} />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    {student.completedCount} completed session{student.completedCount === 1 ? '' : 's'}
                    {student.avgRating ? ` · avg. rating ${student.avgRating.toFixed(1)}/5` : ''}
                  </p>
                  <p className="text-xs text-gray-400">
                    {student.practiceCount} practice activit{student.practiceCount === 1 ? 'y' : 'ies'}
                    {student.avgStars ? ` · avg. ${student.avgStars.toFixed(1)}/3 stars` : ''}
                  </p>
                </div>
                <div className="text-right flex-shrink-0 min-w-[60px]">
                  <p className="text-xs text-gray-400">
                    {student.lastSession ? formatDate(student.lastSession, 'relative') : 'No sessions'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
