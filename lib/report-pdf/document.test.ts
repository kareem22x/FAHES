import fs from 'node:fs'
import path from 'node:path'
import * as mupdf from 'mupdf'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'
import { inspectionSections } from '@/lib/inspection-report'
import type { ReportDocumentData } from './data'

let sampleImage: Buffer | null = null
vi.mock('./data', () => ({
  reportCode: (id: string) => id.replace(/-/g, '').slice(-6).toUpperCase(),
  downloadReportMedia: vi.fn(async () => new Uint8Array(sampleImage ?? [])),
}))

const INSPECTION_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'

async function buildSampleData(): Promise<ReportDocumentData> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c1c21"/><stop offset="1" stop-color="#a8763a"/></linearGradient></defs><rect width="900" height="600" fill="url(#g)"/><rect x="180" y="300" width="540" height="140" rx="40" fill="#f8f7f2"/><circle cx="300" cy="440" r="50" fill="#0c1c21"/><circle cx="600" cy="440" r="50" fill="#0c1c21"/><text x="450" y="200" font-size="52" text-anchor="middle" fill="#f8f7f2">صورة توضيحية</text></svg>`
  sampleImage = await sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer()

  const checklist: Record<string, string> = {}
  for (const section of inspectionSections) {
    for (const item of section.items) checklist[`${section.id}:${item.id}`] = 'سليم'
  }
  checklist['exterior:hood'] = 'ملاحظة'
  checklist['exterior:doors'] = 'متضرر'
  checklist['exterior:bumpers'] = 'مرشوش'
  checklist['engine:leaks'] = 'ملاحظة'

  const notes = [
    'الهيكل الخارجي › غطاء المحرك: فرق لون بسيط بين الغطاء والرفرف الأيمن.',
    'الهيكل الخارجي › الأبواب: خدش عميق مع انبعاج بسيط في الباب الخلفي الأيسر.',
    'المحرك › التسريبات الظاهرة: رطوبة زيت حول غطاء المكينة.',
    'السيارة بشكل عام نظيفة من الداخل، والمكيف يبرد بشكل جيد، والإطارات تحتاج تبديل قريب.',
  ].join('\n')

  const media = [
    { id: 'm1', type: 'image' as const, mimeType: 'image/jpeg', category: 'صور خارجية', fileName: 'front.jpg', objectPath: 'x/1.jpg', createdAt: '2026-12-18T10:00:00Z' },
    { id: 'm2', type: 'image' as const, mimeType: 'image/jpeg', category: 'صور خارجية', fileName: 'rear.jpg', objectPath: 'x/2.jpg', createdAt: '2026-12-18T10:01:00Z' },
    { id: 'm3', type: 'image' as const, mimeType: 'image/jpeg', category: 'المحرك', fileName: 'engine.jpg', objectPath: 'x/3.jpg', createdAt: '2026-12-18T10:02:00Z' },
    { id: 'm4', type: 'image' as const, mimeType: 'image/jpeg', category: 'لوحة العدادات', fileName: 'dashboard.jpg', objectPath: 'x/4.jpg', createdAt: '2026-12-18T10:03:00Z' },
    { id: 'm5', type: 'image' as const, mimeType: 'image/jpeg', category: 'الإطارات', fileName: 'tires.jpg', objectPath: 'x/5.jpg', createdAt: '2026-12-18T10:04:00Z' },
    { id: 'm6', type: 'video' as const, mimeType: 'video/mp4', category: 'المحرك', fileName: 'engine-start.mp4', objectPath: 'x/6.mp4', createdAt: '2026-12-18T10:05:00Z' },
    { id: 'm7', type: 'document' as const, mimeType: 'application/pdf', category: 'تقرير الفحص', fileName: 'previous-inspection-report-2025.pdf', objectPath: 'x/7.pdf', createdAt: '2026-12-18T10:06:00Z' },
  ]

  return {
    inspection: {
      id: INSPECTION_ID,
      customerId: 'c1',
      vehicle: { make: 'تويوتا', model: 'كامري', year: 2022, mileage: 120000, color: 'أبيض لؤلؤي', vin: 'JTNB11HK803123456', plateNumber: 'أ ب ج 1234' },
      city: 'الدمام',
      district: 'الشاطئ',
      address: 'شارع الأمير محمد بن فهد، بجوار محطة الوقود',
      services: ['فحص شامل', 'فحص محرك وناقل حركة'],
      scheduledAt: '2026-12-17T12:00:00Z',
      notes: 'أسئلة للبائع: الصبغ والصدمات، المكينة والتسريبات، الكفرات\nالسيارة للاستخدام العائلي وأفضل فحص المحرك والقير.',
      termsVersion: '2026-10-v1',
      termsAcceptedAt: null,
      status: 'completed',
      assignedInspectorId: 'i1',
      acceptedOfferId: 'o1',
      paymentStatus: 'unpaid',
      paymentId: null,
      paymentAmount: null,
      paymentCurrency: 'SAR',
      paymentMethod: null,
      paymentFailureReason: null,
      paidAt: null,
      offers: [{ id: 'o1', inspectorId: 'i1', inspectorName: 'خالد الحربي', price: 250, note: '', status: 'accepted', createdAt: 1 }],
      createdAt: 1,
    },
    inspectorName: 'خالد الحربي',
    checklist,
    notes,
    submittedAt: '2026-12-18T11:30:00Z',
    media,
  }
}

function pdfPages(bytes: Uint8Array): string[] {
  const doc = mupdf.Document.openDocument(bytes, 'application/pdf')
  const pages: string[] = []
  for (let i = 0; i < doc.countPages(); i += 1) {
    pages.push(doc.loadPage(i).toStructuredText(undefined).asText())
  }
  return pages
}

describe('inspection report PDF document', () => {
  it('builds a complete, multi-page, searchable document in Arabic and English', async () => {
    const data = await buildSampleData()
    const { buildReportPdf } = await import('./document')
    const sampleDir = process.env.REPORT_PDF_SAMPLE_DIR

    for (const locale of ['ar', 'en'] as const) {
      const bytes = await buildReportPdf(data, { locale })
      if (sampleDir) {
        fs.mkdirSync(sampleDir, { recursive: true })
        fs.writeFileSync(path.join(sampleDir, `report-sample-${locale}.pdf`), bytes)
      }
      expect(bytes.byteLength).toBeGreaterThan(20000)
      expect(Buffer.from(bytes.slice(0, 5)).toString('latin1')).toBe('%PDF-')

      const pages = pdfPages(bytes)
      expect(pages.length).toBeGreaterThanOrEqual(5)
      const full = pages.join('\n')

      // Header, cover metadata and the un-reversed identifiers/digits.
      expect(full).toContain(INSPECTION_ID)
      expect(full).toContain('JTNB11HK803123456')
      expect(full).not.toContain('000,021')
      expect(full).toContain('FAHES · INSPECTION REPORT · 3B4C5D')

      if (locale === 'ar') {
        expect(full).toContain('تقرير فحص سيارة')
        expect(full).toContain('تويوتا كامري')
        // RTL lines extract in visual chunk order: the digit sits between the two phrases.
        expect(full).toContain('راجع')
        expect(full).toContain('بنود قبل ما تقرر')
        expect(full).toContain('120,000')
        expect(full).toContain('نظيفة من الداخل')
        expect(full).toContain('بشكل جيد')
        expect(full).toContain('البائع')
        expect(full).toContain('نهاية التقرير')
      } else {
        expect(full).toContain('Vehicle inspection report · Fahes')
        expect(full).toContain('Review 4 items before you decide')
        expect(full).toContain('Indicative score 93%')
        expect(full).toContain('120,000 km')
        expect(full).toContain('Inspector notes')
        expect(full).toContain('Ask the seller')
        expect(full).toContain('End of report · 3B4C5D')
        expect(full).not.toContain('5 photos · 1 videos')
      }

      // Running footer with page numbers on every page.
      pages.forEach((page, index) => {
        expect(page).toContain('FAHES · INSPECTION REPORT · 3B4C5D')
        const marker = locale === 'ar'
          ? new RegExp(`${pages.length}\\s*من\\s*${index + 1}`)
          : new RegExp(`${index + 1}\\s*of\\s*${pages.length}`)
        expect(page).toMatch(marker)
      })
    }
  }, 60000)
})
