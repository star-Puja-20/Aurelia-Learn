import type { ChoiceItem, ExerciseItem, ExerciseSet, OrderItem, TypeItem } from './exercises'
import { EXERCISE_SETS } from './exercises'
import { isTypedAnswerCorrect, normalizeAnswer } from './answer-check'

export type SubmittedAnswer = { questionId: string; answer: unknown }

export type ScoredSubmission = {
  set: ExerciseSet
  correct: number
  total: number
  percentage: number
  stars: 1 | 2 | 3
  completed: boolean
  results: boolean[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function answerIsCorrect(item: ExerciseItem, answer: unknown) {
  if (item.kind === 'choice') return typeof answer === 'string' && answer === (item as ChoiceItem).answer
  if (item.kind === 'type') return typeof answer === 'string' && isTypedAnswerCorrect(answer, (item as TypeItem).answers, item.caseSensitive)
  if (!Array.isArray(answer) || !answer.every(part => typeof part === 'string')) return false
  const expected = (item as OrderItem).parts
  return answer.length === expected.length && answer.every((part, index) => normalizeAnswer(part) === normalizeAnswer(expected[index]))
}

export function getExerciseSet(setId: string) {
  return EXERCISE_SETS.find(set => set.id === setId) ?? null
}

export function scoreExerciseSubmission(setId: unknown, rawAnswers: unknown): ScoredSubmission | null {
  if (typeof setId !== 'string' || !Array.isArray(rawAnswers)) return null
  const set = getExerciseSet(setId)
  if (!set || rawAnswers.length !== set.items.length) return null

  const answers: SubmittedAnswer[] = []
  const seen = new Set<string>()
  for (const raw of rawAnswers) {
    if (!isRecord(raw) || typeof raw.questionId !== 'string' || !('answer' in raw)) return null
    const expectedId = `${set.id}:${answers.length}`
    if (raw.questionId !== expectedId || seen.has(raw.questionId)) return null
    seen.add(raw.questionId)
    answers.push({ questionId: raw.questionId, answer: raw.answer })
  }

  const results = answers.map((entry, index) => answerIsCorrect(set.items[index], entry.answer))
  const correct = results.filter(Boolean).length
  const total = set.items.length
  const percentage = Math.round((correct / total) * 100)
  const stars: 1 | 2 | 3 = percentage >= 90 ? 3 : percentage >= 60 ? 2 : 1
  return { set, correct, total, percentage, stars, completed: true, results }
}
