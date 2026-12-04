import { describe, expect, it } from 'vitest'
import {
  canTransition,
  checklistProgress,
  isChecklistComplete,
  isTerminal,
  nextChecklistKey,
  STATUS_META,
} from './state-machine'
import { EMPTY_CHECKLIST } from './data'

describe('request lifecycle', () => {
  it('allows the happy path in order', () => {
    expect(canTransition('searching', 'en_route')).toBe(true)
    expect(canTransition('en_route', 'inspecting')).toBe(true)
    expect(canTransition('inspecting', 'completed')).toBe(true)
  })

  it('refuses to skip steps', () => {
    expect(canTransition('searching', 'inspecting')).toBe(false)
    expect(canTransition('searching', 'completed')).toBe(false)
    expect(canTransition('en_route', 'completed')).toBe(false)
  })

  it('allows cancellation until the job is finished', () => {
    expect(canTransition('searching', 'cancelled')).toBe(true)
    expect(canTransition('en_route', 'cancelled')).toBe(true)
    expect(canTransition('inspecting', 'cancelled')).toBe(true)
    expect(canTransition('completed', 'cancelled')).toBe(false)
  })

  it('treats finished and cancelled as terminal', () => {
    expect(isTerminal('completed')).toBe(true)
    expect(isTerminal('cancelled')).toBe(true)
    expect(isTerminal('inspecting')).toBe(false)
  })

  it('maps every status onto the four-step rail', () => {
    expect(STATUS_META.searching.step).toBe(0)
    expect(STATUS_META.en_route.step).toBe(1)
    expect(STATUS_META.inspecting.step).toBe(2)
    expect(STATUS_META.completed.step).toBe(3)
    expect(STATUS_META.cancelled.step).toBe(0)
  })
})

describe('inspection checklist', () => {
  it('starts empty and reports the first unchecked key', () => {
    expect(checklistProgress(EMPTY_CHECKLIST)).toBe(0)
    expect(isChecklistComplete(EMPTY_CHECKLIST)).toBe(false)
    expect(nextChecklistKey(EMPTY_CHECKLIST)).toBe('engine')
  })

  it('advances in display order and finishes on the last item', () => {
    const checklist = { ...EMPTY_CHECKLIST, engine: true, transmission: true }
    expect(checklistProgress(checklist)).toBe(2)
    expect(nextChecklistKey(checklist)).toBe('suspension')

    const full = {
      engine: true,
      transmission: true,
      suspension: true,
      electrical: true,
      body: true,
    }
    expect(isChecklistComplete(full)).toBe(true)
    expect(nextChecklistKey(full)).toBeNull()
  })
})
