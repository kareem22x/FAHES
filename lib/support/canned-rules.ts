/**
 * Pure validation for saved support replies (canned responses).
 * Shared by the server action and the client manager so both enforce the same
 * limits — the database also has CHECK constraints on label/body length.
 */

export type CannedInput = {
  label: string
  body: string
  category: string | null
}

export type CannedParse = { ok: true; value: CannedInput } | { ok: false; error: string }

export const CANNED_LIMITS = {
  labelMin: 2,
  labelMax: 120,
  bodyMin: 2,
  bodyMax: 4000,
  categoryMax: 40,
} as const

export const CANNED_ERRORS = {
  label: 'عنوان الرد يجب أن يكون بين حرفين و120 حرفًا.',
  body: 'نص الرد يجب أن يكون بين حرفين و4000 حرف.',
  category: 'التصنيف طويل جدًا (40 حرفًا كحد أقصى).',
} as const

export function validateCannedInput(raw: unknown): CannedParse {
  const record = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const label = typeof record.label === 'string' ? record.label.trim() : ''
  const body = typeof record.body === 'string' ? record.body.trim() : ''
  const categoryRaw = typeof record.category === 'string' ? record.category.trim() : ''

  if (label.length < CANNED_LIMITS.labelMin || label.length > CANNED_LIMITS.labelMax) {
    return { ok: false, error: CANNED_ERRORS.label }
  }
  if (body.length < CANNED_LIMITS.bodyMin || body.length > CANNED_LIMITS.bodyMax) {
    return { ok: false, error: CANNED_ERRORS.body }
  }
  if (categoryRaw.length > CANNED_LIMITS.categoryMax) {
    return { ok: false, error: CANNED_ERRORS.category }
  }
  return { ok: true, value: { label, body, category: categoryRaw || null } }
}
