import { describe, expect, it } from 'vitest'
import {
  CONTRACT_TYPES,
  allowedTransitions,
  canTransition,
  contractTermText,
  defaultClauses,
  feeSummary,
  formatContractAmount,
  normalizeClauses,
  riyadhToday,
  transitionLabel,
  validateContract,
  type ContractValues,
} from '@/lib/admin/recruitment-rules'

function base(overrides: Record<string, unknown> = {}) {
  return {
    inspectorName: 'حسن عبدالله الأحمد',
    nationalId: '1000000001',
    phone: '0550000001',
    email: 'Hassan2026@fa.co',
    city: 'الدمام',
    contractType: 'service',
    startDate: '2026-12-19',
    endDate: '2027-12-18',
    feeModel: 'per_inspection',
    feeAmount: '1500',
    feePercent: '',
    cities: 'الدمام، الخبر، الجبيل',
    scope: 'فحص السيارات في المنطقة الشرقية',
    clauses: JSON.stringify(defaultClauses('service')),
    notes: '',
    ...overrides,
  }
}

function valueOf(raw: Record<string, unknown>): ContractValues {
  const parsed = validateContract(raw)
  if (!parsed.ok) throw new Error(`expected valid, got: ${parsed.error}`)
  return parsed.value
}

describe('validateContract', () => {
  it('accepts a complete contract and normalises its fields', () => {
    const value = valueOf(base())
    expect(value.inspectorName).toBe('حسن عبدالله الأحمد')
    expect(value.email).toBe('hassan2026@fa.co')
    expect(value.phone).toBe('0550000001')
    expect(value.feeAmount).toBe(1500)
    expect(value.feePercent).toBeNull()
    expect(value.cities).toEqual(['الدمام', 'الخبر', 'الجبيل'])
    expect(value.clauses.length).toBeGreaterThan(5)
    expect(value.endDate).toBe('2027-12-18')
  })

  it('accepts an open-ended contract (no end date) and optional identity fields', () => {
    const value = valueOf(base({ endDate: '', nationalId: '', phone: '', email: '' }))
    expect(value.endDate).toBeNull()
    expect(value.nationalId).toBe('')
    expect(value.phone).toBe('')
    expect(value.email).toBe('')
  })

  it('normalises a +966 phone number to the local 05 form', () => {
    expect(valueOf(base({ phone: '+966550000001' })).phone).toBe('0550000001')
  })

  it('rejects a short name', () => {
    const parsed = validateContract(base({ inspectorName: 'ح' }))
    expect(parsed.ok).toBe(false)
  })

  it('rejects a malformed national id', () => {
    expect(validateContract(base({ nationalId: '12345' })).ok).toBe(false)
    expect(validateContract(base({ nationalId: '3000000001' })).ok).toBe(false)
  })

  it('rejects a non-Saudi mobile number', () => {
    expect(validateContract(base({ phone: '0111234567' })).ok).toBe(false)
  })

  it('rejects a malformed email', () => {
    expect(validateContract(base({ email: 'not-an-email' })).ok).toBe(false)
  })

  it('rejects an end date before the start date', () => {
    expect(validateContract(base({ endDate: '2026-12-18' })).ok).toBe(false)
  })

  it('rejects an impossible calendar date', () => {
    expect(validateContract(base({ startDate: '2026-02-31' })).ok).toBe(false)
  })

  it('requires a percentage between 0 and 100 for the percentage fee model', () => {
    expect(validateContract(base({ feeModel: 'percentage', feePercent: '120' })).ok).toBe(false)
    const ok = valueOf(base({ feeModel: 'percentage', feePercent: '15' }))
    expect(ok.feePercent).toBe(15)
    expect(ok.feeAmount).toBe(1500)
  })

  it('rejects a negative fee and accepts zero', () => {
    expect(validateContract(base({ feeAmount: '-1' })).ok).toBe(false)
    expect(valueOf(base({ feeAmount: '0' })).feeAmount).toBe(0)
  })

  it('rejects unknown contract types and fee models', () => {
    expect(validateContract(base({ contractType: 'freelance' })).ok).toBe(false)
    expect(validateContract(base({ feeModel: 'crypto' })).ok).toBe(false)
  })

  it('rejects clauses that are not a list of {title, body}', () => {
    expect(validateContract(base({ clauses: 'not json' })).ok).toBe(false)
    expect(validateContract(base({ clauses: JSON.stringify([{ title: '', body: 'x' }]) })).ok).toBe(false)
    expect(validateContract(base({ clauses: JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ title: `بند ${i}`, body: 'نص' }))) })).ok).toBe(false)
  })

  it('rejects oversized notes and scope', () => {
    expect(validateContract(base({ notes: 'x'.repeat(1001) })).ok).toBe(false)
    expect(validateContract(base({ scope: 'x'.repeat(2001) })).ok).toBe(false)
  })
})

describe('status transitions', () => {
  it('follows the hiring lifecycle', () => {
    expect(allowedTransitions('draft')).toEqual(['sent', 'cancelled'])
    expect(canTransition('draft', 'sent')).toBe(true)
    expect(canTransition('sent', 'signed')).toBe(true)
    expect(canTransition('signed', 'active')).toBe(true)
    expect(canTransition('active', 'terminated')).toBe(true)
  })

  it('refuses skipping steps and moving out of terminal states', () => {
    expect(canTransition('draft', 'active')).toBe(false)
    expect(canTransition('active', 'draft')).toBe(false)
    expect(canTransition('terminated', 'active')).toBe(false)
    expect(canTransition('cancelled', 'sent')).toBe(false)
  })

  it('labels each allowed move', () => {
    expect(transitionLabel('draft', 'sent')).toBe('إرسال للفاحص للتوقيع')
    expect(transitionLabel('sent', 'signed')).toBe('تسجيل توقيع الفاحص')
    expect(transitionLabel('active', 'terminated')).toBe('إنهاء العقد')
  })
})

describe('templates and formatting', () => {
  it('offers default clauses for every contract type', () => {
    for (const type of CONTRACT_TYPES) {
      const clauses = defaultClauses(type)
      expect(clauses.length).toBeGreaterThanOrEqual(8)
      for (const clause of clauses) {
        expect(clause.title.length).toBeGreaterThan(1)
        expect(clause.body.length).toBeGreaterThan(10)
      }
    }
  })

  it('formats fees per model', () => {
    expect(feeSummary('per_inspection', 1500, null)).toContain('لكل فحص')
    expect(feeSummary('percentage', 0, 15)).toContain('15%')
    expect(feeSummary('monthly', 4000, null)).toContain('شهريًّا')
    expect(feeSummary('fixed', 9000, null)).toContain('مبلغ مقطوع')
    expect(formatContractAmount(1500)).toBe('1,500')
  })

  it('describes the term with and without an end date', () => {
    expect(contractTermText('2026-12-19', '2027-12-18')).toBe('من 2026-12-19 إلى 2027-12-18')
    expect(contractTermText('2026-12-19', null)).toContain('غير محددة المدة')
  })

  it('drops malformed stored clauses instead of throwing', () => {
    expect(normalizeClauses([{ title: 'بند', body: 'نص' }, null, { title: 'x' }])).toEqual([{ title: 'بند', body: 'نص' }])
    expect(normalizeClauses('bad')).toEqual([])
  })

  it('formats today in Riyadh as YYYY-MM-DD', () => {
    expect(riyadhToday(Date.UTC(2026, 11, 18, 22, 0, 0))).toBe('2026-12-19')
  })
})
