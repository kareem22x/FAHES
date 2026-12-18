export const inspectionTermsVersion = '2026-10-v1'

/**
 * The services a customer can actually order. `name` is what `/api/inspections`
 * accepts; `slug` is the value used in `/requests/new?service=`. The landing page
 * and the booking wizard both read this list so they cannot advertise a service
 * the form does not offer.
 */
export const inspectionServices = [
  { slug: 'full', name: 'فحص شامل', hint: 'الأنظمة الأساسية في تقرير واحد' },
  { slug: 'mechanical', name: 'فحص ميكانيكي', hint: 'المحرك وناقل الحركة والتعليق' },
  { slug: 'body', name: 'فحص هيكل وبوية', hint: 'الحوادث والدهان وإصلاحات الهيكل' },
  { slug: 'computer', name: 'فحص كمبيوتر', hint: 'قراءة أعطال الكمبيوتر وسجل الصيانة' },
] as const

/* ---- Field rules ----------------------------------------------------------
   The wizard and `/api/inspections` both call these, so a request the form
   accepts is never refused by the server, and the other way round. */

export const bookingLimits = {
  make: 60,
  model: 60,
  color: 40,
  vinMin: 5,
  vin: 40,
  plate: 20,
  mileage: 2_000_000,
  yearMin: 1950,
  district: 80,
  address: 240,
  /** Covers the listing line and the customer's own notes together. */
  notes: 1000,
  listingUrl: 300,
} as const

export const isRequiredText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.trim().length <= max

export const isOptionalText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length <= max

export const isVehicleYear = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) &&
  value >= bookingLimits.yearMin && value <= new Date().getFullYear() + 1

/** `null` means the customer did not give it. */
export const isOptionalMileage = (value: unknown): value is number | null =>
  value === null ||
  (typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= bookingLimits.mileage)

/** Empty, or long enough to be a chassis number. */
export const isOptionalVin = (value: unknown): value is string =>
  isOptionalText(value, bookingLimits.vin) &&
  (value.trim() === '' || value.trim().length >= bookingLimits.vinMin)

/* ---- Listing link ---------------------------------------------------------
   There is no column for it: it is the first line of `notes`. */

const listingLabel = 'رابط الإعلان:'

export function isListingUrl(value: string): boolean {
  // `new URL` drops line breaks and accepts `https:x`, so both are ruled out first.
  if (value.length > bookingLimits.listingUrl || !/^https?:\/\/[^\s\u0000-\u001f\u007f-\u009f]+$/i.test(value)) return false
  try {
    new URL(value)
    return true
  } catch {
    return false
  }
}

export function joinBookingNotes(listingUrl: string, notes: string): string {
  const url = listingUrl.trim()
  return [url && `${listingLabel} ${url}`, notes.trim()].filter(Boolean).join('\n')
}

/** What follows the label on the first line, or `null` when there is no such line. */
function listingLine(notes: string): string | null {
  const first = notes.trim().split('\n', 1)[0]
  return first.startsWith(listingLabel) ? first.slice(listingLabel.length).trim() : null
}

export function hasValidListingLine(notes: string): boolean {
  const url = listingLine(notes)
  return url === null || isListingUrl(url)
}

/** Older requests have no listing line, so all of their notes come back as `text`. */
export function splitBookingNotes(notes: string): { listingUrl: string; text: string } {
  const text = notes.trim()
  const url = listingLine(text)
  if (url === null || !isListingUrl(url)) return { listingUrl: '', text }
  return { listingUrl: url, text: text.split('\n').slice(1).join('\n').trim() }
}

/* ---- What the customer wants looked at -------------------------------------
   Also a line of `notes`: «ركّز على: …». Each choice is a section of the report,
   so the report can answer it. */

const focusLabel = 'ركّز على:'

export const bookingFocusOptions = [
  { name: 'الصبغ والصدمات', section: 'exterior' },
  { name: 'الشاص', section: 'chassis' },
  { name: 'المكينة والتسريبات', section: 'engine' },
  { name: 'القير', section: 'transmission' },
  { name: 'المكيف', section: 'ac' },
  { name: 'الفرامل', section: 'brakes' },
  { name: 'الكفرات', section: 'tires' },
  { name: 'الكهرباء', section: 'electrical' },
] as const

export type BookingFocus = typeof bookingFocusOptions[number]['name']

export function splitBookingFocus(text: string): { focus: BookingFocus[]; rest: string } {
  const lines = text.split('\n')
  const at = lines.findIndex((line) => line.trim().startsWith(focusLabel))
  if (at < 0) return { focus: [], rest: text }
  const names = lines[at].trim().slice(focusLabel.length).split('،').map((name) => name.trim())
  const focus = bookingFocusOptions.map((option) => option.name).filter((name) => names.includes(name))
  // The customer wrote such a line by hand: leave it in their own words.
  if (focus.length !== names.length) return { focus: [], rest: text }
  return { focus, rest: lines.filter((_, index) => index !== at).join('\n').trim() }
}

export function joinBookingFocus(focus: readonly string[], rest: string): string {
  return [focus.length > 0 ? `${focusLabel} ${focus.join('، ')}` : '', rest.trim()].filter(Boolean).join('\n')
}

export type CreateInspectionPayload = {
  vehicle: {
    make: string
    model: string
    year: number
    mileage: number | null
    color: string
    vin: string
    plateNumber: string
  }
  city: string
  district: string
  address: string
  services: string[]
  scheduledAt: string
  notes: string
  termsAccepted: true
  termsVersion: typeof inspectionTermsVersion
}
