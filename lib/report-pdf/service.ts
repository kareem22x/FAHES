import type { Locale } from '@/lib/i18n/config'
import {
  loadReportDocumentData,
  readStoredReportPdf,
  reportCode,
  storeReportPdf,
} from './data'
import { buildReportPdf } from './document'

/** Bump when the document layout changes so stale cached files are not served. */
const DOCUMENT_VERSION = 'v1'

export type ReportPdfResult = {
  bytes: Uint8Array
  code: string
  fileName: string
  asciiFileName: string
  cached: boolean
}

async function generateAndStore(input: {
  inspectionId: string
  requesterId: string
  locale: Locale
  role?: 'customer' | 'inspector'
}): Promise<ReportPdfResult | null> {
  const data = await loadReportDocumentData({
    inspectionId: input.inspectionId,
    requesterId: input.requesterId,
    role: input.role,
  })
  if (!data) return null
  const bytes = await buildReportPdf(data, { locale: input.locale })
  const code = reportCode(data.inspection.id)
  await storeReportPdf(data.inspection.id, input.locale, bytes, DOCUMENT_VERSION)
  return {
    bytes,
    code,
    fileName: `تقرير-فاحص-${code}.pdf`,
    asciiFileName: `fahes-report-${code}.pdf`,
    cached: false,
  }
}

/**
 * Returns the inspection report as a complete PDF document: a previously
 * generated copy when available, otherwise a freshly built one that is cached
 * in the private inspection bucket for the next request.
 */
export async function getOrBuildReportPdf(input: {
  inspectionId: string
  requesterId: string
  locale: Locale
  role?: 'customer' | 'inspector'
}): Promise<ReportPdfResult | null> {
  const data = await loadReportDocumentData({
    inspectionId: input.inspectionId,
    requesterId: input.requesterId,
    role: input.role,
  })
  if (!data) return null
  const code = reportCode(data.inspection.id)
  const stored = await readStoredReportPdf(data.inspection.id, input.locale, DOCUMENT_VERSION)
  if (stored) {
    return {
      bytes: stored,
      code,
      fileName: `تقرير-فاحص-${code}.pdf`,
      asciiFileName: `fahes-report-${code}.pdf`,
      cached: true,
    }
  }
  const bytes = await buildReportPdf(data, { locale: input.locale })
  await storeReportPdf(data.inspection.id, input.locale, bytes, DOCUMENT_VERSION)
  return {
    bytes,
    code,
    fileName: `تقرير-فاحص-${code}.pdf`,
    asciiFileName: `fahes-report-${code}.pdf`,
    cached: false,
  }
}

/**
 * Called right after the inspector submits the report, so the document exists
 * as soon as the customer can see the report. Failures are logged only — the
 * report itself is already saved, and the PDF route rebuilds on demand.
 */
export async function prepareReportPdfAtSubmit(inspectionId: string, inspectorId: string) {
  try {
    await generateAndStore({ inspectionId, requesterId: inspectorId, locale: 'ar', role: 'inspector' })
  } catch (error) {
    console.error('Pre-generating report PDF after submit failed', error)
  }
}
