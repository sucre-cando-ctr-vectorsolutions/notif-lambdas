import { describe, it, expect } from 'vitest'
import { TERMINAL_CAUSES, MATCH_MODES, PREDICATE_OPS, EVENT_TYPES, CONDITION_FIELDS } from '../causeOptions'

describe('causeOptions constants', () => {
  it('exports TERMINAL_CAUSES with expected values', () => {
    expect(TERMINAL_CAUSES).toContain('COMPLAINT')
    expect(TERMINAL_CAUSES).toContain('DELIVERED')
    expect(TERMINAL_CAUSES).toContain('BOUNCE_HARD')
    expect(TERMINAL_CAUSES).toContain('BOUNCE_SOFT')
    expect(TERMINAL_CAUSES).toContain('UNKNOWN')
    expect(TERMINAL_CAUSES.length).toBe(10)
  })

  it('exports MATCH_MODES', () => {
    expect(MATCH_MODES).toEqual(['any', 'latest', 'scan'])
  })

  it('exports PREDICATE_OPS with array and existence ops', () => {
    expect(PREDICATE_OPS).toContain('equals')
    expect(PREDICATE_OPS).toContain('in')
    expect(PREDICATE_OPS).toContain('notIn')
    expect(PREDICATE_OPS).toContain('exists')
    expect(PREDICATE_OPS).toContain('notExists')
    expect(PREDICATE_OPS).toContain('regex')
    expect(PREDICATE_OPS).toContain('smtpClass')
    expect(PREDICATE_OPS.length).toBe(8)
  })

  it('exports EVENT_TYPES', () => {
    expect(EVENT_TYPES).toContain('COMPLAINT')
    expect(EVENT_TYPES).toContain('BOUNCE')
    expect(EVENT_TYPES).toContain('DELIVERED')
    expect(EVENT_TYPES).toContain('SUBMITTED')
    expect(EVENT_TYPES.length).toBe(9)
  })

  it('exports CONDITION_FIELDS', () => {
    expect(CONDITION_FIELDS).toContain('type')
    expect(CONDITION_FIELDS).toContain('smtpStatus')
    expect(CONDITION_FIELDS).toContain('diagnostic')
    expect(CONDITION_FIELDS).toContain('bounceType')
    expect(CONDITION_FIELDS.length).toBe(9)
  })
})
