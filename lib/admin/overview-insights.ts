/**
 * Pure helpers behind the overview's charts and standing panels.
 *
 * Kept out of `app/(admin)/admin/(console)/page.tsx` on purpose: that page is
 * `force-dynamic`, so anything written inline there is unreachable from a unit
 * test. Everything here takes plain rows and a `now` timestamp and returns
 * numbers — no Supabase, no React, no clock of its own.
 *
 * Day boundaries follow Riyadh (UTC+3, no DST). Saudi Arabia has no daylight
 * saving, so a fixed offset is exact and avoids depending on the server's
 * local timezone or on `Intl` (whose `ar-SA` default calendar is Hijri).
 */

export const RIYADH_OFFSET_MS = 3 * 60 * 60_000

/** 0 = Sunday … 6 = Saturday */
export const WEEKDAY_LABELS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] as const

export const MONTH_LABELS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
] as const

/** Minimal row shape the overview needs — `StoredInspection` satisfies it. */
export type InsightInspection = {
  id: string
  city: string
  status: string
  createdAt: number
  assignedInspectorId: string | null
  services: string[]
  offers: { id: string; inspectorId: string; inspectorName: string; price: number; status: string }[]
  acceptedOfferId: string | null
  paymentAmount: number | null
}

/** Milliseconds shifted into Riyadh wall-clock so UTC getters read Riyadh fields. */
function riyadhShift(ts: number): Date {
  return new Date(ts + RIYADH_OFFSET_MS)
}

/** `YYYY-MM-DD` for the Riyadh calendar day containing `ts`. */
export function riyadhDayKey(ts: number): string {
  return riyadhShift(ts).toISOString().slice(0, 10)
}

/** Riyadh weekday index: 0 = Sunday … 6 = Saturday. */
export function riyadhWeekday(ts: number): number {
  return riyadhShift(ts).getUTCDay()
}

/** «ديسمبر» for the Riyadh month containing `ts`. */
export function riyadhMonthLabel(ts: number): string {
  return MONTH_LABELS[riyadhShift(ts).getUTCMonth()]
}

export type DayPoint = {
  key: string
  /** Weekday name — «خميس» … «اليوم». */
  label: string
  count: number
  isToday: boolean
}

/**
 * Counts per Riyadh day for the last `days` days, oldest first, ending today.
 * `now` anchors "today" so the function is deterministic under test.
 */
export function dailyCounts(
  rows: readonly { createdAt: number }[],
  now: number,
  days = 7,
): DayPoint[] {
  const span = Math.max(1, Math.floor(days))
  const buckets = new Map<string, DayPoint>()
  const ordered: DayPoint[] = []

  for (let offset = span - 1; offset >= 0; offset -= 1) {
    const ts = now - offset * 86_400_000
    const key = riyadhDayKey(ts)
    const point: DayPoint = {
      key,
      label: WEEKDAY_LABELS[riyadhWeekday(ts)],
      count: 0,
      isToday: offset === 0,
    }
    buckets.set(key, point)
    ordered.push(point)
  }

  for (const row of rows) {
    const bucket = buckets.get(riyadhDayKey(row.createdAt))
    if (bucket) bucket.count += 1
  }

  // The last point is "today" by construction; relabel so the chart reads
  // «اليوم» instead of repeating the weekday name already shown beside it.
  const last = ordered[ordered.length - 1]
  if (last) {
    last.isToday = true
    last.label = 'اليوم'
  }
  return ordered
}

/**
 * SVG polyline points for a tiny sparkline. Values are mapped onto
 * `[pad, height - pad]`; a flat series draws a level midline rather than
 * dividing by zero.
 */
export function sparklinePoints(values: readonly number[], width = 70, height = 24, pad = 2): string {
  if (values.length === 0) return ''
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min
  const usableW = Math.max(1, width - pad * 2)
  const usableH = Math.max(1, height - pad * 2)
  return values
    .map((value, index) => {
      const x = values.length === 1 ? width / 2 : pad + (index / (values.length - 1)) * usableW
      const ratio = span === 0 ? 0.5 : (value - min) / span
      const y = pad + (1 - ratio) * usableH
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

export type InspectorStanding = {
  id: string
  name: string
  city: string
  completed: number
  /** Completed relative to the leader, 0–100 — drives the bar width. */
  share: number
}

/**
 * Inspectors ranked by completed inspections. `names` maps user id → display
 * name; when an id is missing the name on the accepted offer is used instead
 * (offers carry `inspectorName`, so a completed job is never nameless).
 */
export function topInspectors(
  rows: readonly InsightInspection[],
  names: ReadonlyMap<string, string> | Record<string, string>,
  limit = 4,
): InspectorStanding[] {
  const lookup = (id: string) =>
    names instanceof Map ? names.get(id) : (names as Record<string, string>)[id]

  const tally = new Map<string, { completed: number; cities: Map<string, number>; offerName: string }>()

  for (const row of rows) {
    const inspectorId = row.assignedInspectorId
    if (!inspectorId) continue
    let entry = tally.get(inspectorId)
    if (!entry) {
      const accepted = row.offers.find((offer) => offer.id === row.acceptedOfferId) ?? row.offers[0]
      entry = { completed: 0, cities: new Map(), offerName: accepted?.inspectorName ?? '' }
      tally.set(inspectorId, entry)
    }
    entry.cities.set(row.city, (entry.cities.get(row.city) ?? 0) + 1)
    if (row.status === 'completed') entry.completed += 1
  }

  const ranked = [...tally.entries()]
    .map(([id, entry]) => {
      const city =
        [...entry.cities.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? '—'
      return {
        id,
        name: lookup(id) || entry.offerName || 'فاحص',
        city,
        completed: entry.completed,
      }
    })
    .filter((item) => item.completed > 0)
    .sort((left, right) => right.completed - left.completed || left.name.localeCompare(right.name, 'ar'))
    .slice(0, Math.max(0, limit))

  const top = ranked[0]?.completed ?? 0
  return ranked.map((item) => ({
    ...item,
    share: top > 0 ? Math.round((item.completed / top) * 100) : 0,
  }))
}

export type CityStanding = { city: string; count: number; share: number }

/** Cities with the most requests, share relative to the busiest city. */
export function topCities(rows: readonly { city: string }[], limit = 5): CityStanding[] {
  const tally = new Map<string, number>()
  for (const row of rows) {
    const city = row.city?.trim()
    if (!city) continue
    tally.set(city, (tally.get(city) ?? 0) + 1)
  }
  const ranked = [...tally.entries()]
    .map(([city, count]) => ({ city, count }))
    .sort((left, right) => right.count - left.count || left.city.localeCompare(right.city, 'ar'))
    .slice(0, Math.max(0, limit))
  const top = ranked[0]?.count ?? 0
  return ranked.map((item) => ({
    ...item,
    share: top > 0 ? Math.round((item.count / top) * 100) : 0,
  }))
}

export type MonthProgress = {
  monthLabel: string
  total: number
  completed: number
  active: number
  cancelled: number
  /** Completed ÷ total, 0–100. */
  percent: number
}

/** Requests created in the current Riyadh month, split by outcome. */
export function monthProgress(rows: readonly { status: string; createdAt: number }[], now: number): MonthProgress {
  const prefix = riyadhDayKey(now).slice(0, 7)
  const inMonth = rows.filter((row) => riyadhDayKey(row.createdAt).slice(0, 7) === prefix)
  const completed = inMonth.filter((row) => row.status === 'completed').length
  const cancelled = inMonth.filter((row) => row.status === 'cancelled').length
  const total = inMonth.length
  return {
    monthLabel: riyadhMonthLabel(now),
    total,
    completed,
    active: total - completed - cancelled,
    cancelled,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
  }
}

/** «فحص شامل» or «هيكل وبوية +1» — first service plus a count of extras. */
export function serviceSummary(services: readonly string[]): string {
  const cleaned = services.map((service) => service.trim()).filter(Boolean)
  if (cleaned.length === 0) return '—'
  return cleaned.length === 1 ? cleaned[0] : `${cleaned[0]} +${cleaned.length - 1}`
}

/** Accepted-offer price, falling back to the recorded payment amount. */
export function inspectionAmount(row: Pick<InsightInspection, 'offers' | 'acceptedOfferId' | 'paymentAmount'>): number | null {
  const accepted = row.offers.find((offer) => offer.id === row.acceptedOfferId)
  if (accepted) return accepted.price
  if (typeof row.paymentAmount === 'number') return row.paymentAmount
  return null
}
