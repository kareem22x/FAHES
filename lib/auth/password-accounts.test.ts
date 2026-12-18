import { describe, expect, it } from 'vitest'
import { normalizePasswordLoginEmail, verifyPasswordLogin } from './password-accounts'

describe('password login accounts', () => {
  it('accepts the two configured email/password pairs', () => {
    expect(verifyPasswordLogin('hassan2026@fa.co', 'hassan2026')?.email).toBe('hassan2026@fa.co')
    expect(verifyPasswordLogin('ali2026@fa.co', 'Ali2026')?.email).toBe('ali2026@fa.co')
  })

  it('normalises the email (case and surrounding spaces)', () => {
    expect(normalizePasswordLoginEmail('  Hassan2026@FA.co ')).toBe('hassan2026@fa.co')
    expect(verifyPasswordLogin(' HASSAN2026@FA.CO ', 'hassan2026')?.name).toBe('حسن')
  })

  it('rejects wrong passwords, wrong emails and empty input', () => {
    expect(verifyPasswordLogin('hassan2026@fa.co', 'hassan2027')).toBeNull()
    expect(verifyPasswordLogin('hassan2026@fa.co', 'Ali2026')).toBeNull()
    expect(verifyPasswordLogin('ali2026@fa.co', 'ali2026')).toBeNull()
    expect(verifyPasswordLogin('someone@fa.co', 'hassan2026')).toBeNull()
    expect(verifyPasswordLogin('', '')).toBeNull()
  })
})
