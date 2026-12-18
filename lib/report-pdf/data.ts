import type { StoredInspection } from '@/lib/inspection-store'
import { getInspectorInspection, listCustomerInspections } from '@/lib/inspection-store'
import { getInspectionReport } from '@/lib/inspection-report-store'
import { getSupabaseAdmin } from '@/lib/supabase/server'
import { getUserById } from '@/lib/user-store'
import type { Locale } from '@/lib/i18n/config'

export type ReportDocumentMedia = {
  id: string
  type: 'image' | 'video' | 'document'
  mimeType: string
  category: string
  fileName: string
  objectPath: string
  createdAt: string
}

export type ReportDocumentData = {
  inspection: StoredInspection
  inspectorName: string | null
  checklist: Record<string, string>
  notes: string
  submittedAt: string
  media: ReportDocumentMedia[]
}

const mediaBucket = 'inspection-media'
const reportFolder = 'report-pdf'

function throwIfError(error: { message: string } | null) {
  if (error) throw new Error(`Supabase report document operation failed: ${error.message}`)
}

/** Object path of the stored PDF for this inspection and language. */
export function storedReportPath(inspectionId: string, locale: Locale, version: string) {
  return `${inspectionId}/${reportFolder}/fahes-report-${locale}-${version}.pdf`
}

export function reportCode(inspectionId: string) {
  return inspectionId.replace(/-/g, '').slice(-6).toUpperCase()
}

async function loadInspection(inspectionId: string, requesterId: string, role: 'customer' | 'inspector') {
  if (role === 'customer') {
    const inspections = await listCustomerInspections(requesterId)
    const found = inspections.find((item) => item.id === inspectionId)
    if (!found || found.status !== 'completed') return null
    return { inspection: found, inspectorName: found.offers.find((offer) => offer.id === found.acceptedOfferId)?.inspectorName ?? null }
  }
  const found = await getInspectorInspection(inspectionId, requesterId, [])
  if (!found || found.assignedInspectorId !== requesterId) return null
  let inspectorName = found.myOffer?.inspectorName ?? null
  if (!inspectorName) {
    const user = await getUserById(requesterId)
    inspectorName = user?.name ?? null
  }
  // `getInspectorInspection` strips the offers list, but StoredInspection fields we read are intact.
  const { myOffer: _myOffer, ...inspection } = found
  return { inspection: inspection as StoredInspection, inspectorName }
}

/**
 * Loads everything the PDF document needs. Tries the customer ownership first,
 * then the assigned inspector, so the same route serves both surfaces without
 * trusting a client-supplied role.
 */
export async function loadReportDocumentData(input: {
  inspectionId: string
  requesterId: string
  role?: 'customer' | 'inspector'
}): Promise<ReportDocumentData | null> {
  const roles: ('customer' | 'inspector')[] = input.role ? [input.role] : ['customer', 'inspector']
  for (const role of roles) {
    const owned = await loadInspection(input.inspectionId, input.requesterId, role)
    if (!owned) continue
    const report = await getInspectionReport({
      inspectionId: input.inspectionId,
      requesterId: input.requesterId,
      role,
    })
    if (!report || !report.submittedAt) return null

    const checklist: Record<string, string> = {}
    if (report.checklist && typeof report.checklist === 'object' && !Array.isArray(report.checklist)) {
      for (const [key, value] of Object.entries(report.checklist)) {
        if (typeof value === 'string') checklist[key] = value
      }
    }

    const { data: mediaRows, error: mediaError } = await getSupabaseAdmin()
      .from('inspection_media')
      .select('id,media_type,mime_type,category,original_filename,object_path,created_at')
      .eq('inspection_id', input.inspectionId)
      .order('created_at', { ascending: true })
    throwIfError(mediaError)

    return {
      inspection: owned.inspection,
      inspectorName: owned.inspectorName,
      checklist,
      notes: report.notes ?? '',
      submittedAt: report.submittedAt,
      media: (mediaRows ?? []).map((row) => ({
        id: row.id,
        type: row.media_type as ReportDocumentMedia['type'],
        mimeType: row.mime_type,
        category: row.category,
        fileName: row.original_filename,
        objectPath: row.object_path,
        createdAt: row.created_at,
      })),
    }
  }
  return null
}

/** Returns a stored PDF if one was generated earlier, otherwise null. */
export async function readStoredReportPdf(inspectionId: string, locale: Locale, version: string): Promise<Uint8Array | null> {
  try {
    const { data, error } = await getSupabaseAdmin()
      .storage
      .from(mediaBucket)
      .download(storedReportPath(inspectionId, locale, version))
    if (error || !data) return null
    return new Uint8Array(await data.arrayBuffer())
  } catch {
    return null
  }
}

/** Best-effort cache of a generated PDF in the private inspection bucket. */
export async function storeReportPdf(inspectionId: string, locale: Locale, bytes: Uint8Array, version: string): Promise<void> {
  try {
    const { error } = await getSupabaseAdmin()
      .storage
      .from(mediaBucket)
      .upload(storedReportPath(inspectionId, locale, version), bytes, {
        contentType: 'application/pdf',
        upsert: true,
      })
    if (error) console.error('Storing report PDF failed', error.message)
  } catch (error) {
    console.error('Storing report PDF failed', error)
  }
}

export async function downloadReportMedia(objectPath: string): Promise<Uint8Array | null> {
  try {
    const { data, error } = await getSupabaseAdmin()
      .storage
      .from(mediaBucket)
      .download(objectPath)
    if (error || !data) return null
    return new Uint8Array(await data.arrayBuffer())
  } catch {
    return null
  }
}
