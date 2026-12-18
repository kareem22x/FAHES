import type { StoredInspection } from '@/lib/inspection-store'
import type { SupportTicket } from '@/lib/support/store'

/**
 * What is stuck right now, worked out from the rows the overview already loads.
 * The limits below are this console's own; they are not promises to customers.
 */

const HOUR = 60 * 60_000

export const attentionLimits = {
  noOffersHours: 24,
  noChoiceHours: 24,
  startGraceHours: 1,
  reportHours: 6,
} as const

export type AttentionKind = 'request' | 'visit' | 'support'

export type AttentionItem = {
  id: string
  kind: AttentionKind
  title: string
  reason: string
  /** What the person reading the list can do about it. */
  next: string
  /** How long past the limit, in milliseconds. */
  lateBy: number
  href: string
}

const requestHref = (id: string) => `/admin/inspections?q=${encodeURIComponent(id)}`

function inspectionItem(inspection: StoredInspection, now: number): AttentionItem | null {
  const visit = Date.parse(inspection.scheduledAt)
  const base = {
    id: inspection.id,
    title: `${inspection.vehicle.make} ${inspection.vehicle.model} ${inspection.vehicle.year} · ${inspection.city}`,
    href: requestHref(inspection.id),
  }
  const pending = inspection.offers.filter((offer) => offer.status === 'pending')

  if (inspection.status === 'open') {
    if (Number.isFinite(visit) && visit < now) {
      return { ...base, kind: 'request', reason: 'فات الموعد والطلب لسه مفتوح', next: 'تواصل مع العميل لموعد جديد أو ألغ الطلب', lateBy: now - visit }
    }
    if (pending.length === 0) {
      const lateBy = now - inspection.createdAt - attentionLimits.noOffersHours * HOUR
      return lateBy > 0 ? { ...base, kind: 'request', reason: 'ما وصله أي عرض', next: 'كلّم فاحصين يغطون المدينة', lateBy } : null
    }
    const firstOffer = Math.min(...pending.map((offer) => offer.createdAt))
    const lateBy = now - firstOffer - attentionLimits.noChoiceHours * HOUR
    return lateBy > 0 ? { ...base, kind: 'request', reason: `العميل ما اختار من ${pending.length === 1 ? 'عرض واحد' : `${pending.length} عروض`}`, next: 'ذكّر العميل بالعروض', lateBy } : null
  }

  if (!Number.isFinite(visit)) return null
  if (inspection.status === 'assigned') {
    const lateBy = now - visit - attentionLimits.startGraceHours * HOUR
    return lateBy > 0 ? { ...base, kind: 'visit', reason: 'فات الموعد والفاحص ما تحرك', next: 'تأكد من الفاحص', lateBy } : null
  }
  if (inspection.status === 'on_the_way' || inspection.status === 'arrived' || inspection.status === 'inspecting') {
    const lateBy = now - visit - attentionLimits.reportHours * HOUR
    return lateBy > 0 ? { ...base, kind: 'visit', reason: 'الفحص بدأ والتقرير ما انرسل', next: 'تابع الفاحص عشان يرسل التقرير', lateBy } : null
  }
  return null
}

function ticketItem(ticket: SupportTicket, now: number): AttentionItem | null {
  if (ticket.status === 'resolved' || ticket.status === 'closed') return null
  if (ticket.firstResponseAt !== null || ticket.slaDueAt === null || ticket.slaDueAt >= now) return null
  return {
    id: ticket.id,
    kind: 'support',
    title: `${ticket.ticketNumber} · ${ticket.subject}`,
    reason: 'تذكرة بدون أول رد',
    next: 'افتحها ورد على صاحبها',
    lateBy: now - ticket.slaDueAt,
    href: `/admin/support/${encodeURIComponent(ticket.id)}`,
  }
}

export function listAttention(inspections: StoredInspection[], tickets: SupportTicket[], now: number): AttentionItem[] {
  return [
    ...inspections.map((inspection) => inspectionItem(inspection, now)),
    ...tickets.map((ticket) => ticketItem(ticket, now)),
  ]
    .filter((item): item is AttentionItem => item !== null)
    .sort((a, b) => b.lateBy - a.lateBy)
}

export function lateLabel(lateBy: number): string {
  const hours = Math.floor(lateBy / HOUR)
  if (hours < 1) return 'أقل من ساعة'
  if (hours < 24) return hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتين' : hours <= 10 ? `${hours} ساعات` : `${hours} ساعة`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'يوم' : days === 2 ? 'يومين' : days <= 10 ? `${days} أيام` : `${days} يوم`
}
