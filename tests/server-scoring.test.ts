import { describe, expect, it } from 'vitest'
import { scoreExerciseSubmission } from '@/lib/server-scoring'

describe('server-authoritative exercise scoring', () => {
  const setId = 'letter-reading-a'

  function answers(values: unknown[]) {
    return values.map((answer, index) => ({ questionId: `${setId}:${index}`, answer }))
  }

  it('scores only answers validated against the server exercise set', () => {
    const result = scoreExerciseSubmission(setId, answers(['b', 'm', 's', 'a', 't']))
    expect(result?.correct).toBe(5)
    expect(result?.percentage).toBe(100)
    expect(result?.stars).toBe(3)
  })

  it('rejects missing, extra, duplicate, or unknown questions', () => {
    expect(scoreExerciseSubmission(setId, answers(['b']))) .toBeNull()
    expect(scoreExerciseSubmission(setId, [...answers(['b', 'm', 's', 'a', 't']), { questionId: `${setId}:5`, answer: 'x' }])).toBeNull()
    expect(scoreExerciseSubmission(setId, [
      { questionId: `${setId}:0`, answer: 'b' },
      { questionId: `${setId}:0`, answer: 'm' },
      ...answers(['s', 'a', 't']).map((entry, index) => ({ ...entry, questionId: `${setId}:${index + 2}` })),
    ])).toBeNull()
    expect(scoreExerciseSubmission('unknown-set', answers(['b', 'm', 's', 'a', 't']))).toBeNull()
  })

  it('calculates partial and zero scores within bounds', () => {
    const partial = scoreExerciseSubmission(setId, answers(['b', 'wrong', 'wrong', 'wrong', 'wrong']))
    expect(partial).toMatchObject({ correct: 1, total: 5, percentage: 20, stars: 1, completed: true })
    const zero = scoreExerciseSubmission(setId, answers(['x', 'x', 'x', 'x', 'x']))
    expect(zero?.correct).toBe(0)
    expect(zero?.percentage).toBe(0)
    expect(zero?.stars).toBe(1)
  })

  it('supports typed and ordered answers with normalization', () => {
    const typed = scoreExerciseSubmission('letter-written-a', [
      { questionId: 'letter-written-a:0', answer: ' C ' },
      { questionId: 'letter-written-a:1', answer: 'D' },
      { questionId: 'letter-written-a:2', answer: 'S' },
      { questionId: 'letter-written-a:3', answer: 'f' },
      { questionId: 'letter-written-a:4', answer: 'h' },
    ])
    expect(typed?.correct).toBe(5)
  })
})
