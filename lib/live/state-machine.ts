import type { ChecklistKey, LiveStatus } from './types'
import { CHECKLIST_KEYS } from './types'

/**
 * The request lifecycle, in one place.
 *
 * Both the client tracker and the inspector console derive their affordances
 * from this table rather than from ad-hoc `status === …` checks scattered
 * across components. A status that is not listed as a destination is not
 * reachable — the reducer refuses it, so a stale timer cannot resurrect a
 * cancelled job or complete one that was never accepted.
 */
const TRANSITIONS: Record<LiveStatus, readonly LiveStatus[]> = {
  searching: ['en_route', 'cancelled'],
  en_route: ['inspecting', 'cancelled'],
  inspecting: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

export function canTransition(from: LiveStatus, to: LiveStatus): boolean {
  return TRANSITIONS[from].includes(to)
}

export function isTerminal(status: LiveStatus): boolean {
  return TRANSITIONS[status].length === 0
}

export type StatusMeta = {
  label: string
  title: string
  description: string
  /** 0-based index on the four-step rail. Cancelled keeps the last reached step. */
  step: number
}

export const STATUS_META: Record<LiveStatus, StatusMeta> = {
  searching: {
    label: 'البحث عن فاحص',
    title: 'نبحث لك عن فاحص قريب',
    description: 'تم بث طلبك لأقرب الفاحصين المتاحين في الدمام.',
    step: 0,
  },
  en_route: {
    label: 'الفاحص في الطريق',
    title: 'فاحصك في الطريق إليك',
    description: 'تابع وصول الفاحص إلى موقع السيارة لحظة بلحظة.',
    step: 1,
  },
  inspecting: {
    label: 'جاري الفحص',
    title: 'بدأ فحص سيارتك',
    description: 'الفاحص يمر على بنود الفحص الآن، وسيصل تقريرك فور الانتهاء.',
    step: 2,
  },
  completed: {
    label: 'اكتمل الفحص',
    title: 'تقريرك جاهز',
    description: 'انتهى الفحص بنجاح، وتقريرك محفوظ في حسابك.',
    step: 3,
  },
  cancelled: {
    label: 'تم الإلغاء',
    title: 'أُلغي الطلب',
    description: 'لم يتم خصم أي مبلغ. يمكنك طلب فاحص جديد في أي وقت.',
    step: 0,
  },
}

export const TRACKER_STEPS = [
  { status: 'searching', label: 'البحث' },
  { status: 'en_route', label: 'في الطريق' },
  { status: 'inspecting', label: 'جاري الفحص' },
  { status: 'completed', label: 'اكتمل' },
] as const

export function checklistProgress(checklist: Record<ChecklistKey, boolean>): number {
  return CHECKLIST_KEYS.filter((key) => checklist[key]).length
}

export function isChecklistComplete(checklist: Record<ChecklistKey, boolean>): boolean {
  return checklistProgress(checklist) === CHECKLIST_KEYS.length
}

/** The first unchecked item, in display order. */
export function nextChecklistKey(
  checklist: Record<ChecklistKey, boolean>,
): ChecklistKey | null {
  return CHECKLIST_KEYS.find((key) => !checklist[key]) ?? null
}
