'use client'

import React, { useEffect, useRef, useState } from 'react'
import { ArrowUp, Bot, BookOpenCheck, Check, LoaderCircle, Mic, MicOff, Save, Sparkles, UserRound, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import type { DBStudent } from '@/lib/types'

type ChatMessage = { role: 'user' | 'assistant'; content: string }
type Mode = 'notes' | 'assessment' | 'chat'
type Assessment = { label: 'correct' | 'slightly_right' | 'incorrect' | 'wrong'; feedback: string }

export function DashboardAssistant({ students }: { students: DBStudent[] }) {
  const [mode, setMode] = useState<Mode>('notes')
  const [studentId, setStudentId] = useState(students[0]?.id ?? '')
  const [note, setNote] = useState('')
  const [noteSaved, setNoteSaved] = useState(false)
  const [savingNote, setSavingNote] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [exerciseDraft, setExerciseDraft] = useState('')
  const [assessmentQuestion, setAssessmentQuestion] = useState('')
  const [expectedAnswer, setExpectedAnswer] = useState('')
  const [studentAnswer, setStudentAnswer] = useState('')
  const [assessment, setAssessment] = useState<Assessment | null>(null)
  const [assessmentRevealed, setAssessmentRevealed] = useState(false)
  const [exerciseComplete, setExerciseComplete] = useState(false)
  const [assessing, setAssessing] = useState(false)
  const [progress, setProgress] = useState<{ rounds: number; recommendation: string; exerciseSummary: Array<{ label: string; accuracy: number; total: number }>; assessmentSummary: Array<{ label: string; count: number }> } | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [chatDraft, setChatDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const chatEndRef = useRef<HTMLDivElement>(null)
  const student = students.find(item => item.id === studentId)

  useEffect(() => {
    setProgress(null)
    setAssessment(null)
    setAssessmentRevealed(false)
    setExerciseComplete(false)
    if (!studentId) return
    fetch(`/api/teacher/student-report?studentId=${encodeURIComponent(studentId)}`)
      .then(response => response.ok ? response.json() : null)
      .then(data => { if (data) setProgress({ rounds: data.totalRounds ?? 0, recommendation: data.recommendation, exerciseSummary: data.exerciseSummary ?? [], assessmentSummary: data.assessmentSummary ?? [] }) })
      .catch(() => setProgress(null))
  }, [studentId])

  useEffect(() => {
    if (!studentId && students.length) setStudentId(students[0].id)
  }, [studentId, students])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, sending, mode])

  useEffect(() => () => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null
      recorder.stop()
    }
    streamRef.current?.getTracks().forEach(track => track.stop())
  }, [])

  async function saveNote() {
    const content = note.trim()
    if (!student || !content || savingNote) return
    setSavingNote(true)
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, content }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to save note')
      setNoteSaved(true)
      toast.success('Note saved to the student record.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save note')
    } finally {
      setSavingNote(false)
    }
  }

  async function makeExercises() {
    const content = note.trim()
    if (!student || !content || generating) return
    setGenerating(true)
    setExerciseDraft('')
    try {
      const response = await fetch('/api/ai/exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, note: content }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to create exercises')
      setExerciseDraft(data.exercises)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to create exercises')
    } finally {
      setGenerating(false)
    }
  }

  async function assessAnswer() {
    if (!student || !assessmentQuestion.trim() || !expectedAnswer.trim() || !studentAnswer.trim() || assessing) return
    setAssessing(true)
    setAssessment(null)
    setAssessmentRevealed(false)
    setExerciseComplete(false)
    try {
      const response = await fetch('/api/ai/assess-answer', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: student.id, level: student.current_level, question: assessmentQuestion, expectedAnswer, studentAnswer }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to assess answer')
      setAssessment({ label: data.label, feedback: data.feedback })
      toast.success('Assessment ready. It stays hidden until you reveal it.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to assess answer')
    } finally {
      setAssessing(false)
    }
  }

  async function keepAssessment() {
    if (!student || !assessment) return
    const content = `AI assessment: ${assessment.label}\nQuestion: ${assessmentQuestion}\nExpected answer: ${expectedAnswer}\nStudent answer: ${studentAnswer}\nTeacher feedback: ${assessment.feedback}`
    try {
      const response = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId: student.id, content }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to save assessment')
      toast.success('Assessment saved to private student notes.')
      setAssessment(null)
      setAssessmentRevealed(false)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save assessment')
    }
  }

  async function toggleRecording() {
    if (recording) {
      recorderRef.current?.stop()
      setRecording(false)
      return
    }
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error('Voice notes need microphone support and a secure HTTPS connection.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop())
        streamRef.current = null
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (!blob.size) return
        setTranscribing(true)
        try {
          const form = new FormData()
          const extension = blob.type.includes('mp4') ? 'mp4' : 'webm'
          form.append('audio', blob, `teacher-note.${extension}`)
          const response = await fetch('/api/ai/whisper', { method: 'POST', body: form })
          const data = await response.json()
          if (!response.ok) throw new Error(data.error ?? 'Transcription failed')
          setNote(current => [current.trim(), data.text?.trim()].filter(Boolean).join(' '))
          setNoteSaved(false)
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Transcription failed')
        } finally {
          setTranscribing(false)
        }
      }
      recorder.start()
      setRecording(true)
    } catch (error) {
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      toast.error(error instanceof Error ? error.message : 'Unable to start recording')
    }
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = chatDraft.trim()
    if (!student || !message || sending) return
    const history = messages.slice(-16)
    setMessages(current => [...current, { role: 'user', content: message }])
    setChatDraft('')
    setSending(true)
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, studentName: student.full_name, level: student.current_level, history, progressContext: progress ? `${progress.rounds} saved rounds. ${progress.recommendation} ${progress.exerciseSummary.map(item => `${item.label}: ${item.accuracy}% over ${item.total} questions`).join('; ')} Saved answer assessments: ${progress.assessmentSummary.map(item => `${item.label} ${item.count}`).join(', ') || 'none'}.`.slice(0, 2500) : '' }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to send message')
      setMessages(current => [...current, { role: 'assistant', content: data.reply }])
    } catch (error) {
      setMessages(current => [...current, { role: 'assistant', content: error instanceof Error ? error.message : 'Unable to send message.' }])
    } finally {
      setSending(false)
    }
  }

  return (
    <Card className="flex min-h-[620px] flex-col overflow-hidden xl:order-2 xl:sticky xl:top-5 xl:max-h-[calc(100vh-7rem)]">
      <CardHeader className="border-b border-gray-100 pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-lg"><Sparkles className="h-5 w-5 text-sky-500" /> Aurelia Assistant</CardTitle>
          <select aria-label="Choose student" value={studentId} onChange={event => { setStudentId(event.target.value); setNote(''); setNoteSaved(false); setExerciseDraft(''); setAssessment(null); setAssessmentRevealed(false); setExerciseComplete(false); setAssessmentQuestion(''); setExpectedAnswer(''); setStudentAnswer(''); setMessages([]); setChatDraft('') }} disabled={!students.length || savingNote || generating || sending || recording || transcribing || assessing} className="max-w-[48%] rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-700">
            {students.length ? students.map(item => <option key={item.id} value={item.id}>{item.full_name}{item.is_active ? '' : ' (inactive)'}</option>) : <option value="">Add a student first</option>}
          </select>
        </div>
        <div className="mt-3 grid grid-cols-3 rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Assistant mode">
          <button type="button" role="tab" aria-selected={mode === 'notes'} onClick={() => setMode('notes')} className={`rounded-md px-1 py-2 text-xs font-semibold ${mode === 'notes' ? 'bg-white text-navy-800 shadow-sm' : 'text-gray-500'}`}>Notes → exercises</button>
          <button type="button" role="tab" aria-selected={mode === 'assessment'} onClick={() => setMode('assessment')} className={`rounded-md px-1 py-2 text-xs font-semibold ${mode === 'assessment' ? 'bg-white text-navy-800 shadow-sm' : 'text-gray-500'}`}>Assess answer</button>
          <button type="button" role="tab" aria-selected={mode === 'chat'} onClick={() => setMode('chat')} className={`rounded-md px-1 py-2 text-xs font-semibold ${mode === 'chat' ? 'bg-white text-navy-800 shadow-sm' : 'text-gray-500'}`}>Teacher chat</button>
        </div>
      </CardHeader>

      {mode === 'notes' ? (
        <CardContent className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <p className="text-xs leading-5 text-gray-500">Write or record an observation about {student?.full_name ?? 'your student'}. Save it to their private notes, or turn it into exercise ideas.</p>
          <textarea value={note} onChange={event => { setNote(event.target.value); setNoteSaved(false) }} maxLength={4000} rows={7} disabled={!student || savingNote} placeholder="Example: Recognises short vowel sounds but needs practice blending them into simple words." aria-label="Teacher observation" className="w-full resize-y rounded-xl border border-gray-200 p-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:bg-gray-50" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant={recording ? 'coral' : 'outline'} size="sm" onClick={toggleRecording} disabled={!student || transcribing} className="gap-2">
              {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{recording ? 'Stop recording' : 'Record note'}
            </Button>
            <Button type="button" size="sm" onClick={saveNote} disabled={!student || !note.trim() || savingNote || noteSaved} className="gap-2"><Save className="h-4 w-4" />{savingNote ? 'Saving…' : noteSaved ? 'Note saved' : 'Save note'}</Button>
          </div>
          {(recording || transcribing) && <p role="status" className="text-xs text-sky-700">{recording ? 'Recording… select Stop recording when finished.' : 'Transcribing voice note…'}</p>}
          <Button type="button" variant="outline" onClick={makeExercises} disabled={!student || !note.trim() || generating} className="mt-1 w-full gap-2">
            {generating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <BookOpenCheck className="h-4 w-4" />}{generating ? 'Creating exercises…' : 'Convert note to exercises'}
          </Button>
          {exerciseDraft && <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-3"><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-navy-800"><BookOpenCheck className="h-4 w-4 text-sky-600" /> Exercise ideas</h3><div className="whitespace-pre-wrap text-sm leading-6 text-gray-700">{exerciseDraft}</div><p className="mt-3 border-t border-sky-100 pt-2 text-[11px] text-gray-500">Review and adapt these suggestions before using them with a student.</p><div className="mt-3 flex gap-2"><Button type="button" size="sm" disabled={!student} onClick={async () => { try { const response = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId: student?.id, content: `Teacher-approved exercise ideas\n\n${exerciseDraft}` }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? 'Unable to keep draft'); toast.success('Exercise ideas saved to private student notes.'); setExerciseDraft('') } catch (error) { toast.error(error instanceof Error ? error.message : 'Unable to keep draft') } }} className="gap-1"><Check className="h-4 w-4" />Keep</Button><Button type="button" size="sm" variant="outline" onClick={() => setExerciseDraft('')} className="gap-1"><X className="h-4 w-4" />Discard</Button></div></div>}
          <p className="mt-auto pt-2 text-[11px] text-gray-400">Voice recordings are transcribed; only the note text is saved. AI exercise ideas are drafts and are not assigned automatically.</p>
        </CardContent>
      ) : mode === 'assessment' ? (
        <CardContent className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <p className="text-xs leading-5 text-gray-500">Enter the task and the child’s answer. The result stays hidden until the exercise or session is over, then you choose to reveal it.</p>
          <label className="text-xs font-semibold text-gray-600">Question or task<textarea value={assessmentQuestion} onChange={event => setAssessmentQuestion(event.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm" placeholder="What did you ask the student?" /></label>
          <label className="text-xs font-semibold text-gray-600">Expected answer<textarea value={expectedAnswer} onChange={event => setExpectedAnswer(event.target.value)} maxLength={1000} rows={2} className="mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm" placeholder="A correct answer or success criteria" /></label>
          <label className="text-xs font-semibold text-gray-600">Student’s answer<textarea value={studentAnswer} onChange={event => setStudentAnswer(event.target.value)} maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-gray-200 p-2.5 text-sm" placeholder="Type what the student said or wrote" /></label>
          <Button type="button" onClick={assessAnswer} disabled={!student || assessing || !assessmentQuestion.trim() || !expectedAnswer.trim() || !studentAnswer.trim()} className="gap-2">{assessing && <LoaderCircle className="h-4 w-4 animate-spin" />}{assessing ? 'Assessing…' : 'Assess privately'}</Button>
          <label className="flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" checked={exerciseComplete} onChange={event => { setExerciseComplete(event.target.checked); if (!event.target.checked) setAssessmentRevealed(false) }} className="rounded border-gray-300" />Exercise or session is over</label>
          {assessment && !assessmentRevealed && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3"><p className="text-sm font-semibold text-amber-900">Assessment hidden from student</p><p className="mt-1 text-xs text-amber-800">Reveal it after you mark the exercise or session over.</p><Button type="button" variant="outline" size="sm" disabled={!exerciseComplete} onClick={() => setAssessmentRevealed(true)} className="mt-3">Reveal to teacher</Button></div>}
          {assessment && assessmentRevealed && <div className="rounded-lg border border-sky-100 bg-sky-50 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-sky-700">{assessment.label.replace('_', ' ')}</p><p className="mt-1 text-sm text-gray-700">{assessment.feedback}</p><div className="mt-3 flex gap-2"><Button type="button" size="sm" onClick={keepAssessment} className="gap-1"><Check className="h-4 w-4" />Keep in notes</Button><Button type="button" size="sm" variant="outline" onClick={() => { setAssessment(null); setAssessmentRevealed(false) }} className="gap-1"><X className="h-4 w-4" />Discard</Button></div></div>}
          <div className="mt-auto rounded-lg border border-gray-100 p-3"><h3 className="text-sm font-semibold text-navy-800">Progress overview</h3>{progress ? <><p className="mt-1 text-xs text-gray-500">{progress.rounds} recorded learning rounds. {progress.recommendation}</p>{progress.exerciseSummary.length > 0 && <div className="mt-2 space-y-1">{progress.exerciseSummary.slice(0, 3).map(item => <p key={item.label} className="flex justify-between gap-2 text-xs text-gray-600"><span>{item.label}</span><span>{item.accuracy}% ({item.total})</span></p>)}</div>}{progress.assessmentSummary.length > 0 && <div className="mt-2 border-t border-gray-100 pt-2"><p className="mb-1 text-[11px] font-semibold text-gray-500">Saved answer assessments</p>{progress.assessmentSummary.map(item => <p key={item.label} className="flex justify-between gap-2 text-xs text-gray-600"><span>{item.label.replace('_', ' ')}</span><span>{item.count}</span></p>)}</div>}</> : <p className="mt-1 text-xs text-gray-500">No saved progress summary is available yet.</p>}</div>
          <p className="text-[11px] text-gray-400">Assessments are teacher-only. Save one to private student notes to keep it beyond this panel session.</p>
        </CardContent>
      ) : (
        <>
          <div className="flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite">
            <div className="flex items-start gap-2"><span className="rounded-lg bg-sky-100 p-1.5 text-sky-700"><Bot className="h-4 w-4" /></span><p className="rounded-xl bg-gray-50 p-3 text-sm leading-5 text-gray-700">Hi! Ask me for lesson ideas or ways to support {student?.full_name ?? 'your student'}.</p></div>
            {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex items-start gap-2 ${message.role === 'user' ? 'justify-end' : ''}`}>
              {message.role === 'assistant' && <span className="rounded-lg bg-sky-100 p-1.5 text-sky-700"><Bot className="h-4 w-4" /></span>}
              <p className={`max-w-[88%] whitespace-pre-wrap rounded-xl p-3 text-sm leading-5 ${message.role === 'user' ? 'bg-sky-600 text-white' : 'bg-gray-50 text-gray-700'}`}>{message.content}</p>
              {message.role === 'user' && <span className="rounded-lg bg-gray-100 p-1.5 text-gray-600"><UserRound className="h-4 w-4" /></span>}
            </div>)}
            {sending && <p className="text-xs text-gray-400">Aurelia is thinking…</p>}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={sendMessage} className="border-t border-gray-100 p-3">
            <div className="flex items-end gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2 focus-within:border-sky-400">
              <textarea value={chatDraft} onChange={event => setChatDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} rows={1} maxLength={2000} disabled={!student || sending} aria-label="Message the teacher assistant" placeholder="Ask a teaching question…" className="max-h-24 min-h-9 flex-1 resize-y bg-transparent px-1 py-2 text-sm outline-none placeholder:text-gray-400" />
              <Button type="submit" size="icon" aria-label="Send message" disabled={!student || !chatDraft.trim() || sending} className="h-9 w-9 shrink-0"><ArrowUp className="h-4 w-4" /></Button>
            </div>
            <p className="mt-2 text-center text-[11px] text-gray-400">A separate chat from your note and exercise drafts.</p>
          </form>
        </>
      )}
    </Card>
  )
}
