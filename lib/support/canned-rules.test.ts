import { describe, expect, it } from 'vitest'
import { validateCannedInput } from '@/lib/support/canned-rules'

describe('validateCannedInput', () => {
  it('accepts a complete reply and trims its fields', () => {
    const result = validateCannedInput({ label: '  اعتذار  ', body: ' نعتذر عن التأخير ', category: ' inspection_issue ' })
    expect(result).toEqual({ ok: true, value: { label: 'اعتذار', body: 'نعتذر عن التأخير', category: 'inspection_issue' } })
  })

  it('turns an empty category into null', () => {
    const result = validateCannedInput({ label: 'رد', body: 'نص الرد', category: '  ' })
    expect(result.ok && result.value.category).toBeNull()
  })

  it('rejects a short label or body', () => {
    expect(validateCannedInput({ label: 'x', body: 'نص' }).ok).toBe(false)
    expect(validateCannedInput({ label: 'عنوان', body: ' ' }).ok).toBe(false)
  })

  it('rejects oversized fields', () => {
    expect(validateCannedInput({ label: 'x'.repeat(121), body: 'نص' }).ok).toBe(false)
    expect(validateCannedInput({ label: 'عنوان', body: 'x'.repeat(4001) }).ok).toBe(false)
    expect(validateCannedInput({ label: 'عنوان', body: 'نص', category: 'x'.repeat(41) }).ok).toBe(false)
  })

  it('rejects non-string input safely', () => {
    expect(validateCannedInput(null).ok).toBe(false)
    expect(validateCannedInput({ label: 5, body: [] }).ok).toBe(false)
  })
})
