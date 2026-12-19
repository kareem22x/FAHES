import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
import { buildContractPdf } from '@/lib/admin/contract-pdf'
import { defaultClauses } from '@/lib/admin/recruitment-rules'
import type { ContractRecord } from '@/lib/admin/recruitment'

const sample: ContractRecord = {
  id: '00000000-0000-4000-8000-000000000001',
  contractNumber: 'CTR-2026-0001',
  inspectorUserId: null,
  applicationId: null,
  inspectorName: 'حسن عبدالله الأحمد',
  nationalId: '1000000001',
  phone: '0550000001',
  email: 'hassan2026@fa.co',
  city: 'الدمام',
  contractType: 'service',
  startDate: '2026-12-19',
  endDate: '2027-12-18',
  feeModel: 'per_inspection',
  feeAmount: 1500,
  feePercent: null,
  cities: ['الدمام', 'الخبر'],
  scope: 'فحص السيارات المستعملة في المنطقة الشرقية.',
  clauses: defaultClauses('service'),
  notes: '',
  status: 'sent',
  signedAt: null,
  signedByName: '',
  createdBy: null,
  createdAt: '2026-12-19T09:00:00.000Z',
  updatedAt: '2026-12-19T09:00:00.000Z',
}

describe('buildContractPdf', () => {
  it('renders an Arabic contract to a non-empty PDF', async () => {
    const bytes = await buildContractPdf(sample)
    expect(bytes.length).toBeGreaterThan(5000)
    expect(Buffer.from(bytes.slice(0, 5)).toString('latin1')).toBe('%PDF-')
  })

  it('renders a signed employment contract with an end date omitted', async () => {
    const bytes = await buildContractPdf({
      ...sample,
      contractType: 'employment',
      clauses: defaultClauses('employment'),
      feeModel: 'monthly',
      feeAmount: 4500,
      endDate: null,
      status: 'active',
      signedAt: '2026-12-20T10:00:00.000Z',
      signedByName: 'حسن عبدالله الأحمد',
    })
    expect(bytes.length).toBeGreaterThan(5000)
  })
})
