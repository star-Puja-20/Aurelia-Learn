'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { ArrowLeft, Edit3, Plus, Star, Brain, Save, Loader2, TrendingUp, Check, Play, Trash2 } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { LevelBadge } from '@/components/ui/badge'
import { StudentAvatar } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDate } from '@/lib/utils'
import { LEVEL_CONFIG, LEVELS_ORDERED } from '@/lib/constants'
import { AVATAR_EMOJIS, AVATAR_COLORS } from '@/lib/constants'
import { toast } from 'sonner'
import type { DBExerciseResult, DBSession, DBStudent, DBTeacherNote, LearningLevel } from '@/lib/types'

const PRACTICE_LABELS: Record<string, string> = { letter: 'Letters', word: 'Words', sentence: 'Sentences', story: 'Story' }

export default function StudentDetailPage() {
  const params = useParams()
  const router = useRouter()
  const studentId = params.id as string

  const [student, setStudent] = useState<DBStudent | undefined>(undefined)
  const [studentLoaded, setStudentLoaded] = useState(false)
  const [savedSessions, setSavedSessions] = useState<DBSession[]>([])
  useEffect(() => {
    // The API only returns students owned by the signed-in teacher, so an ID
    // that belongs to someone else (or does not exist) resolves to "not found".
    let cancelled = false
    fetch('/api/students')
      .then(response => response.ok ? response.json() : { students: [] })
      .then(result => {
        if (!cancelled) setStudent(result.students?.find((item: DBStudent) => item.id === studentId))
      })
      .catch(() => { if (!cancelled) setStudent(undefined) })
      .finally(() => { if (!cancelled) setStudentLoaded(true) })
    return () => { cancelled = true }
  }, [studentId])
  useEffect(() => {
    fetch(`/api/sessions?studentId=${encodeURIComponent(studentId)}`)
      .then(response => response.ok ? response.json() : { sessions: [] })
      .then(result => setSavedSessions(result.sessions ?? []))
      .catch(() => setSavedSessions([]))
  }, [studentId])
  const sessions = savedSessions

  const [noteDialogOpen, setNoteDialogOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [results, setResults] = useState<DBExerciseResult[]>([])
  useEffect(() => {
    fetch(`/api/exercise-results?studentId=${encodeURIComponent(studentId)}`)
      .then(response => response.ok ? response.json() : { results: [] })
      .then(result => setResults(result.results ?? []))
      .catch(() => setResults([]))
  }, [studentId])
  const requestedTab = useSearchParams().get('tab')
  const initialTab = ['overview', 'notes', 'practice', 'ai-plan'].includes(requestedTab ?? '') ? (requestedTab as string) : 'overview'
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [startingPractice, setStartingPractice] = useState(false)
  const [localNotes, setLocalNotes] = useState<DBTeacherNote[]>([])
  useEffect(() => {
    fetch(`/api/notes?studentId=${encodeURIComponent(studentId)}`)
      .then(response => response.ok ? response.json() : { notes: [] })
      .then(result => setLocalNotes(result.notes ?? []))
      .catch(() => setLocalNotes([]))
  }, [studentId])

  const [aiPlan, setAiPlan] = useState('')
  // The plan lives on the student's most recent planned session.
  const planSession = sessions.find(s => s.status === 'planned' && s.ai_plan !== null)
  const [planLoaded, setPlanLoaded] = useState(false)
  useEffect(() => {
    if (planLoaded || sessions.length === 0) return
    setPlanLoaded(true)
    const saved = sessions.find(s => s.status === 'planned' && s.ai_plan)?.ai_plan
    if (saved) setAiPlan(saved)
  }, [sessions, planLoaded])
  const [aiLoading, setAiLoading] = useState(false)
  const [editingPlan, setEditingPlan] = useState(false)
  const [planDraft, setPlanDraft] = useState('')

  const [levelDialogOpen, setLevelDialogOpen] = useState(false)
  const [newLevel, setNewLevel] = useState<LearningLevel>(student?.current_level ?? 'letter')

  const [ratingDialog, setRatingDialog] = useState(false)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [hoverRating, setHoverRating] = useState(0)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editLevel, setEditLevel] = useState<LearningLevel>('letter')
  const [editEmoji, setEditEmoji] = useState('⭐')
  const [editColor, setEditColor] = useState('#4FC3F7')
  const [editActive, setEditActive] = useState(true)
  const [savingStudent, setSavingStudent] = useState(false)

  if (!studentLoaded) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="h-6 w-6 animate-spin mx-auto text-gray-400" />
      </div>
    )
  }

  if (!student) {
    return (
      <div className="p-8 text-center">
        <p className="font-display text-xl text-gray-500">Student not found</p>
        <Button onClick={() => router.back()} className="mt-4" variant="outline">Go back</Button>
      </div>
    )
  }

  const completedSessions = sessions.filter(s => s.status === 'completed')
  const ratedSessions = completedSessions.filter(s => s.quality_rating)
  const avgRating = ratedSessions.length > 0
    ? (ratedSessions.reduce((sum, s) => sum + (s.quality_rating ?? 0), 0) / ratedSessions.length).toFixed(1)
    : '–'

  async function generateAIPlan() {
    if (!student) return
    if (localNotes.length === 0) {
      toast.error('Add a teacher observation before generating an AI plan.')
      return
    }
    setAiLoading(true)
    try {
      const res = await fetch('/api/ai/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: student.full_name,
          level: student.current_level,
          notes: localNotes.map(n => n.content),
          sessionHistory: sessions.map(s => `${s.level} session on ${formatDate(s.created_at)}`),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.plan) throw new Error(data.error ?? 'Could not generate plan')
      setAiPlan(data.plan)
      await persistPlan(data.plan)
      toast.success('AI plan generated!')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not generate plan')
    } finally {
      setAiLoading(false)
    }
  }

  async function saveNote() {
    if (!noteText.trim() || savingNote) return
    setSavingNote(true)
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, content: noteText }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to save note')
      setLocalNotes(n => [result.note, ...n])
      toast.success('Note saved!')
      setNoteText('')
      setNoteDialogOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save note')
    } finally {
      setSavingNote(false)
    }
  }

  // Saves the plan on the student's planned session, creating one if needed.
  async function persistPlan(plan: string) {
    if (!student) return
    if (planSession) {
      const response = await fetch('/api/sessions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: planSession.id, aiPlan: plan }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to save plan')
      setSavedSessions(list => list.map(item => item.id === result.session.id ? result.session : item))
    } else {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, level: student.current_level, status: 'planned', aiPlan: plan }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to save plan')
      setSavedSessions(list => [result.session, ...list])
    }
  }

  async function savePlanEdit() {
    try {
      await persistPlan(planDraft)
      setAiPlan(planDraft)
      setEditingPlan(false)
      toast.success('Plan saved!')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save plan')
    }
  }

  async function startPractice() {
    if (!student || startingPractice) return
    setStartingPractice(true)
    try {
      const learnerLogin = await fetch('/api/student/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId }),
      })
      const learnerLoginResult = await learnerLogin.json()
      if (!learnerLogin.ok) throw new Error(learnerLoginResult.error ?? 'Unable to start learner access')

      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, level: student.current_level, status: 'active', startedAt: new Date().toISOString() }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to start practice')
      router.push(`/student/learn?studentId=${studentId}&sessionId=${result.session.id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to start practice')
      setStartingPractice(false)
    }
  }

  async function deleteStudent() {
    setDeleting(true)
    try {
      const response = await fetch('/api/students', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to delete student')
      toast.success('Student deleted.')
      router.push('/teacher/students')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete student')
      setDeleting(false)
    }
  }

  async function applyLevelChange() {
    try {
      const response = await fetch('/api/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, level: newLevel }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to change level')
      setStudent(result.student)
      toast.success(`Level changed to ${LEVEL_CONFIG[newLevel].label}.`)
      setLevelDialogOpen(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to change level')
    }
  }

  function openEditDialog() {
    setEditName(student!.full_name)
    setEditLevel(student!.current_level)
    setEditEmoji(student!.avatar_emoji)
    setEditColor(student!.avatar_color)
    setEditActive(student!.is_active)
    setEditDialogOpen(true)
  }

  async function saveStudentEdit() {
    if (editName.trim().length < 2) {
      toast.error('Student name must be at least 2 characters.')
      return
    }
    setSavingStudent(true)
    try {
      const response = await fetch('/api/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId,
          fullName: editName,
          level: editLevel,
          avatarEmoji: editEmoji,
          avatarColor: editColor,
          isActive: editActive,
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to update student')
      setStudent(result.student)
      setEditDialogOpen(false)
      toast.success('Student details updated.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update student')
    } finally {
      setSavingStudent(false)
    }
  }

  async function markSessionDone(sessionId: string) {
    try {
      const response = await fetch('/api/sessions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, status: 'completed' }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to update the session')
      setSavedSessions(list => list.map(item => item.id === result.session.id ? result.session : item))
      toast.success('Session marked as completed.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update the session')
    }
  }

  async function rateSession(sessionId: string, rating: number) {
    try {
      const response = await fetch('/api/sessions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, qualityRating: rating }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'Unable to save rating')
      setSavedSessions(list => list.map(item => item.id === result.session.id ? result.session : item))
      toast.success(`Session rated ${rating}/5 ⭐`)
      setRatingDialog(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save rating')
    }
  }

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-500 hover:text-navy-800 mb-6 transition-colors text-sm">
        <ArrowLeft className="h-4 w-4" /> All students
      </button>

      {/* Student header */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-start gap-5 mb-8">
        <StudentAvatar emoji={student.avatar_emoji} color={student.avatar_color} name={student.full_name} size="xl" />
        <div className="flex-1">
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <h1 className="font-display text-3xl text-navy-800">{student.full_name}</h1>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <LevelBadge level={student.current_level} />
                {!student.is_active && (
                  <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Inactive</span>
                )}
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={() => { setNewLevel(student.current_level); setLevelDialogOpen(true) }} className="gap-1.5">
                <TrendingUp className="h-3.5 w-3.5" /> Change level
              </Button>
              <Button size="sm" onClick={startPractice} disabled={startingPractice || !student.is_active} className="gap-1.5">
                <Play className="h-3.5 w-3.5 fill-current" /> {startingPractice ? 'Starting…' : 'Start practice'}
              </Button>
              <Button variant="outline" size="sm" onClick={openEditDialog} className="gap-1.5">
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </Button>
              <Button variant="outline" size="sm" onClick={() => setDeleteOpen(true)} className="gap-1.5 text-coral-600 border-coral-200 hover:bg-coral-50">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-4">
            {[
              { label: 'Sessions', value: completedSessions.length },
              { label: 'Avg. rating', value: avgRating },
              { label: 'Notes', value: localNotes.length },
            ].map(stat => (
              <div key={stat.label} className="bg-white rounded-xl border border-gray-100 p-3 text-center shadow-sm">
                <p className="font-display text-2xl text-navy-800">{stat.value}</p>
                <p className="text-xs text-gray-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <Tabs defaultValue={initialTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="notes">Notes ({localNotes.length})</TabsTrigger>
          <TabsTrigger value="practice">Practice ({results.length})</TabsTrigger>
          <TabsTrigger value="ai-plan">AI Plan</TabsTrigger>
        </TabsList>

        {/* ── Overview ── */}
        <TabsContent value="overview">
          <Card>
            <CardHeader><CardTitle>Session History</CardTitle></CardHeader>
            <CardContent className="p-0">
              {sessions.length === 0 ? (
                <p className="px-6 py-8 text-center text-gray-400 text-sm">No sessions yet</p>
              ) : (
                [...sessions].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .map(session => (
                    <div key={session.id} className="flex items-center gap-4 px-6 py-3 border-b border-gray-50 last:border-0">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        session.status === 'completed' ? 'bg-mint-500' :
                        session.status === 'active'    ? 'bg-gold-500' :
                        session.status === 'planned'   ? 'bg-sky-400' : 'bg-gray-300'
                      }`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-navy-800">
                          {LEVEL_CONFIG[session.level].icon} {LEVEL_CONFIG[session.level].label} session
                        </p>
                        <p className="text-xs text-gray-400">{formatDate(session.created_at, 'long')}</p>
                      </div>
                      <span className="text-xs capitalize text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{session.status}</span>
                      {session.quality_rating ? (
                        <div className="flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className={`h-3 w-3 ${i < session.quality_rating! ? 'text-gold-500 fill-gold-500' : 'text-gray-200'}`} />
                          ))}
                        </div>
                      ) : session.status === 'completed' ? (
                        <button onClick={() => { setSelectedSessionId(session.id); setRatingDialog(true) }}
                          className="text-xs text-sky-500 font-semibold hover:underline">Rate</button>
                      ) : session.status === 'active' ? (
                        <div className="flex items-center gap-3">
                          <Link href={`/student/learn?studentId=${studentId}&sessionId=${session.id}`}
                            className="text-xs text-sky-500 font-semibold hover:underline">Continue</Link>
                          <button onClick={() => markSessionDone(session.id)}
                            className="text-xs text-gray-500 font-semibold hover:underline">Mark done</button>
                        </div>
                      ) : null}
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Notes ── */}
        <TabsContent value="notes">
          <div className="flex justify-end mb-4">
            <Button onClick={() => setNoteDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Add Note
            </Button>
          </div>
          <div className="space-y-3">
            {localNotes.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-gray-400">
                <p className="font-display text-lg mb-1">No notes yet</p>
                <p className="text-sm">Add your first session note above</p>
              </CardContent></Card>
            ) : (
              localNotes.map(note => (
                <Card key={note.id}>
                  <CardContent className="p-5">
                    <span className="text-xs font-semibold text-gray-400">{formatDate(note.created_at, 'long')}</span>
                    <p className="text-sm text-gray-700 leading-relaxed mt-1.5">{note.content}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        {/* ── Practice results ── */}
        <TabsContent value="practice">
          <div className="space-y-3">
            {results.length === 0 ? (
              <Card><CardContent className="py-12 text-center text-gray-400">
                <p className="font-display text-lg mb-1">No practice yet</p>
                <p className="text-sm">Results appear here after {student.full_name} finishes an activity.</p>
              </CardContent></Card>
            ) : results.map(result => (
              <Card key={result.id}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-navy-800 capitalize">{PRACTICE_LABELS[result.activity] ?? result.activity}</p>
                    <p className="text-xs text-gray-400">{formatDate(result.completed_at, 'long')}</p>
                  </div>
                  <div className="flex gap-0.5">
                    {[1, 2, 3].map(i => (
                      <Star key={i} className={`h-4 w-4 ${i <= result.stars ? 'text-gold-500 fill-gold-500' : 'text-gray-200'}`} />
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ── AI Plan ── */}
        <TabsContent value="ai-plan">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle>AI Session Plan</CardTitle>
                <div className="flex gap-2">
                  {aiPlan && !editingPlan && (
                    <Button size="sm" variant="outline" onClick={() => { setPlanDraft(aiPlan); setEditingPlan(true) }}>
                      Edit plan
                    </Button>
                  )}
                  {editingPlan && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setEditingPlan(false)}>Cancel</Button>
                      <Button size="sm" onClick={savePlanEdit} className="gap-1.5">
                        <Save className="h-3.5 w-3.5" /> Save
                      </Button>
                    </>
                  )}
                  {!editingPlan && (
                    <Button size="sm" onClick={generateAIPlan} disabled={aiLoading || localNotes.length === 0} className="gap-1.5">
                      {aiLoading ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating…</> : <><Brain className="h-3.5 w-3.5" /> {aiPlan ? 'Regenerate' : 'Generate plan'}</>}
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {editingPlan ? (
                <textarea value={planDraft} onChange={e => setPlanDraft(e.target.value)}
                  className="w-full h-80 rounded-xl border-2 border-sky-300 p-4 text-sm font-sans leading-relaxed focus:outline-none focus:border-sky-400 transition-colors resize-none" />
              ) : aiPlan ? (
                <pre className="whitespace-pre-wrap text-sm text-gray-700 font-sans leading-relaxed bg-gray-50 rounded-xl p-4">{aiPlan}</pre>
              ) : (
                <div className="text-center py-10 text-gray-400">
                  <Brain className="h-10 w-10 mx-auto mb-3 text-gray-200" />
                  <p className="font-display text-lg mb-1">No plan yet</p>
                  <p className="text-sm">Save a teacher observation first, then generate a plan using it and the session history.</p>
                </div>
              )}
            </CardContent>
          </Card>

        </TabsContent>

      </Tabs>

      {/* Add note dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit student</DialogTitle>
            <DialogDescription>Update this student&apos;s profile details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700" htmlFor="student-name">Full name</label>
              <input id="student-name" value={editName} onChange={event => setEditName(event.target.value)} className="w-full h-10 rounded-xl border-2 border-gray-200 px-3 text-sm focus:outline-none focus:border-sky-400" />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700">Learning level</label>
              <Select value={editLevel} onValueChange={value => setEditLevel(value as LearningLevel)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{LEVELS_ORDERED.map(levelOption => <SelectItem key={levelOption} value={levelOption} className="capitalize">{levelOption}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Avatar</p>
              <div className="flex flex-wrap gap-2">
                {AVATAR_EMOJIS.map(emoji => (
                  <button key={emoji} type="button" onClick={() => setEditEmoji(emoji)} className={`w-9 h-9 rounded-lg text-lg ${editEmoji === emoji ? 'ring-2 ring-sky-500 bg-sky-50' : 'hover:bg-gray-100'}`}>{emoji}</button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {AVATAR_COLORS.map(color => (
                  <button key={color} type="button" onClick={() => setEditColor(color)} className="w-7 h-7 rounded-full flex items-center justify-center" style={{ backgroundColor: color }} aria-label={`Choose avatar colour ${color}`}>
                    {editColor === color && <Check className="h-4 w-4 text-white drop-shadow" />}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              <input type="checkbox" checked={editActive} onChange={event => setEditActive(event.target.checked)} className="h-4 w-4 accent-sky-500" />
              Active student
            </label>
            <div className="flex gap-3 justify-end">
              <Button variant="ghost" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
              <Button onClick={saveStudentEdit} disabled={savingStudent}>{savingStudent ? 'Saving…' : 'Save changes'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Session Note</DialogTitle>
            <DialogDescription>Private to you. AI uses all notes to generate personalised plans.</DialogDescription>
          </DialogHeader>
          <textarea value={noteText} onChange={e => setNoteText(e.target.value)}
            className="w-full h-36 rounded-xl border-2 border-gray-200 p-3 text-sm resize-none focus:outline-none focus:border-sky-400 transition-colors mt-1" />
          <div className="flex gap-3 justify-end mt-1">
            <Button variant="ghost" onClick={() => setNoteDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveNote} disabled={!noteText.trim() || savingNote}>{savingNote ? 'Saving…' : 'Save note'}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {student.full_name}?</DialogTitle>
            <DialogDescription>
              This permanently deletes the student with all of their sessions, notes and practice results. It cannot be undone.
              If you only want to hide them, use Edit and mark them inactive instead.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 mt-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</Button>
            <Button onClick={deleteStudent} disabled={deleting} className="bg-coral-500 hover:bg-coral-600 text-white">
              {deleting ? 'Deleting…' : 'Delete permanently'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Level change dialog */}
      <Dialog open={levelDialogOpen} onOpenChange={setLevelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change {student.full_name}&apos;s Level</DialogTitle>
            <DialogDescription>Only you as their teacher can change their level.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <Select value={newLevel} onValueChange={v => setNewLevel(v as LearningLevel)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {LEVELS_ORDERED.map(l => (
                  <SelectItem key={l} value={l}>
                    {LEVEL_CONFIG[l].icon} {LEVEL_CONFIG[l].label} — {LEVEL_CONFIG[l].description}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-3 justify-end">
              <Button variant="ghost" onClick={() => setLevelDialogOpen(false)}>Cancel</Button>
              <Button onClick={applyLevelChange}>Confirm change</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Session rating dialog */}
      <Dialog open={ratingDialog} onOpenChange={setRatingDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rate this session</DialogTitle>
            <DialogDescription>How well did the session go overall?</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center gap-3 py-4">
            {[1, 2, 3, 4, 5].map(r => (
              <button key={r}
                onMouseEnter={() => setHoverRating(r)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => { if (selectedSessionId) rateSession(selectedSessionId, r) }}
                className="transition-transform hover:scale-125">
                <Star className={`h-9 w-9 transition-colors ${r <= (hoverRating || 0) ? 'text-gold-400 fill-gold-400' : 'text-gray-200 fill-gray-100'}`} />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
