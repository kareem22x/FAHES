import type {
  ChecklistKey,
  GeoPoint,
  InspectionPackage,
  InspectorProfile,
  PackageId,
  PhotoSlot,
  Vehicle,
} from './types'
import { formatAmount } from '@/lib/money'

/* ==========================================================================
   Money, clock, geography — the small pure helpers every surface shares
   ========================================================================== */

/**
 * المبلغ — يُفوَّض إلى `lib/money.ts` ولا يُنسَّق هنا.
 *
 * 🩸 كان هذا السطر `new Intl.NumberFormat('ar-SA')` أي **أرقامًا هندية**
 * (`١٬٢٣٤٫٥`)، بينما `formatArabicNumber` في `lib/inspection-status.ts`
 * يعطي **أرقامًا لاتينية** (`1,234.5`). فالمبلغ الواحد كان يظهر بشكلين في
 * شاشتين — بلا خطأ ولا اختبار يكشفه.
 *
 * وصيغة واحدة ضرورية الآن أكثر من قبل: رمز الريال الجديد رمزٌ عربيّ الشكل
 * يقف على خط أساس الأرقام، و`ar-SA` تفصل الآلاف بـ`٬` فتبدو الأرقام كأنها
 * من نظام كتابة آخر. الشكل المعتمد في السوق: أرقام لاتينية وفاصلة `,`.
 *
 * ⚠️ هذه الدالة تُعيد **الرقم وحده** بلا رمز. الرمز يُرسم بـ`<Price>` في
 * الواجهة، أو `riyalSvgMarkup()` في تقرير HTML. ولا تُضِف `ر.س` هنا.
 */
export function formatSAR(value: number): string {
  return formatAmount(value)
}

/** `mm:ss`, clamped at zero. Used by the ETA and the 20-second offer ring. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function formatTimeOfDay(value: number): string {
  return new Intl.DateTimeFormat('ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

const EARTH_RADIUS_KM = 6371

/** Great-circle distance. Good enough for a city-scale dispatch radius. */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Linear interpolation between two coordinates, clamped to the segment. */
export function alongRoute(from: GeoPoint, to: GeoPoint, progress: number): GeoPoint {
  const t = Math.min(1, Math.max(0, progress))
  return {
    lat: from.lat + (to.lat - from.lat) * t,
    lng: from.lng + (to.lng - from.lng) * t,
  }
}

/* ==========================================================================
   Packages
   ========================================================================== */

export const PACKAGES: readonly InspectionPackage[] = [
  {
    id: 'full',
    name: 'فحص شامل',
    price: 349,
    durationMin: 45,
    points: 120,
    tagline: 'الصورة الكاملة قبل الشراء',
    features: ['المحرك وناقل الحركة', 'الهيكل والدهان', 'الكهرباء والأنظمة', 'التعليق والفرامل'],
    badge: 'الأكثر طلبًا',
  },
  {
    id: 'body',
    name: 'فحص هيكل ومحركات',
    price: 229,
    durationMin: 30,
    points: 80,
    tagline: 'الأساسيات التي تحمي صفقتك',
    features: ['المحرك وناقل الحركة', 'الهيكل والدهان', 'فحص الشاصي'],
  },
]

export function packageById(id: PackageId): InspectionPackage {
  return PACKAGES.find((item) => item.id === id) ?? PACKAGES[0]
}

/* ==========================================================================
   Places — Riyadh is not the market; the product serves the Eastern Province.
   ========================================================================== */

export const DEMO_ORIGIN: GeoPoint = { lat: 26.4207, lng: 50.0888 }
export const DEMO_ADDRESS = 'حي الفيصلية، الدمام'

/** Where the signed-in inspector starts the demo — roughly 3.2 km away. */
export const SELF_LOCATION: GeoPoint = { lat: 26.4430, lng: 50.1080 }

export const SELF_INSPECTOR: InspectorProfile = {
  id: 'self',
  name: 'سالم الحربي',
  phone: '+966500000001',
  rating: 4.9,
  jobs: 1268,
  car: 'هيونداي سوناتا 2024',
  ...SELF_LOCATION,
}

export const FLEET: readonly InspectorProfile[] = [
  {
    id: 'ins-khaled',
    name: 'خالد العتيبي',
    phone: '+966500000011',
    rating: 4.9,
    jobs: 812,
    car: 'تويوتا كامري 2023',
    lat: 26.4320,
    lng: 50.0810,
  },
  {
    id: 'ins-abdulaziz',
    name: 'عبدالعزيز القحطاني',
    phone: '+966500000012',
    rating: 4.8,
    jobs: 640,
    car: 'نيسان التيما 2022',
    lat: 26.4105,
    lng: 50.1000,
  },
  {
    id: 'ins-sultan',
    name: 'سلطان الدوسري',
    phone: '+966500000013',
    rating: 5,
    jobs: 1024,
    car: 'هيونداي سوناتا 2024',
    lat: 26.4400,
    lng: 50.0960,
  },
  {
    id: 'ins-majed',
    name: 'ماجد الشمري',
    phone: '+966500000014',
    rating: 4.7,
    jobs: 388,
    car: 'شيفروليه ماليبو 2023',
    lat: 26.4040,
    lng: 50.0760,
  },
  {
    id: 'ins-faisal',
    name: 'فيصل الغامدي',
    phone: '+966500000015',
    rating: 4.9,
    jobs: 733,
    car: 'كيا كي 5 2023',
    lat: 26.4280,
    lng: 50.1100,
  },
]

export function nearestInspector(
  fleet: readonly InspectorProfile[],
  target: GeoPoint,
): InspectorProfile | null {
  let best: InspectorProfile | null = null
  let bestDistance = Number.POSITIVE_INFINITY

  for (const inspector of fleet) {
    const candidate = distanceKm(inspector, target)
    if (candidate < bestDistance) {
      best = inspector
      bestDistance = candidate
    }
  }

  return best
}

/* ==========================================================================
   Vehicle defaults — prefilled so the preview can be driven in one tap
   ========================================================================== */

export const VEHICLE_MAKES = [
  'تويوتا',
  'هيونداي',
  'نيسان',
  'هوندا',
  'لكزس',
  'كيا',
  'فورد',
  'شيفروليه',
  'مرسيدس',
  'بي إم دبليو',
  'جي إم سي',
  'أخرى',
] as const

export const VEHICLE_YEARS = Array.from({ length: 22 }, (_, index) => String(2026 - index))

export const DEFAULT_VEHICLE: Vehicle = {
  make: 'تويوتا',
  model: 'كامري',
  year: '2023',
  plate: '222 BRT',
}

export function isVehicleComplete(vehicle: Vehicle): boolean {
  return (
    vehicle.make.trim().length > 0 &&
    vehicle.model.trim().length > 0 &&
    vehicle.year.trim().length > 0 &&
    vehicle.plate.trim().length >= 4
  )
}

/* ==========================================================================
   Inspection checklist
   ========================================================================== */

export type ChecklistItem = {
  key: ChecklistKey
  label: string
  hint: string
}

export const CHECKLIST_ITEMS: readonly ChecklistItem[] = [
  { key: 'engine', label: 'المحرك', hint: 'التسريبات، الزيت، التشغيل البارد' },
  { key: 'transmission', label: 'ناقل الحركة', hint: 'التعشيق، الانزلاق، الأصوات' },
  { key: 'suspension', label: 'نظام التعليق', hint: 'المساعدين، المقصات، الاهتزاز' },
  { key: 'electrical', label: 'الكهرباء والأنظمة', hint: 'البطارية، الإضاءة، لوحة العدادات' },
  { key: 'body', label: 'الهيكل والدهان', hint: 'الشاصي، السمكرة، آثار الرش' },
]

export const EMPTY_CHECKLIST: Record<ChecklistKey, boolean> = {
  engine: false,
  transmission: false,
  suspension: false,
  electrical: false,
  body: false,
}

/* ==========================================================================
   Evidence photo slots
   ========================================================================== */

export type PhotoSlotDefinition = {
  slot: PhotoSlot
  label: string
  hint: string
  required: boolean
}

export const PHOTO_SLOTS: readonly PhotoSlotDefinition[] = [
  { slot: 'overview', label: 'صورة عامة', hint: 'أمامي ٣/٤ للسيارة', required: true },
  { slot: 'odometer', label: 'العداد', hint: 'قراءة العداد بوضوح', required: true },
  { slot: 'damage', label: 'ملاحظات', hint: 'أي ضرر أو صدأ ظاهر', required: false },
]

/* ==========================================================================
   Demo customers — only used to simulate an inspector's incoming job
   ========================================================================== */

export type DemoCustomer = {
  name: string
  phone: string
  vehicle: Vehicle
  address: string
  lat: number
  lng: number
  packageId: PackageId
}

export const DEMO_CUSTOMERS: readonly DemoCustomer[] = [
  {
    name: 'عبدالله الحربي',
    phone: '+966500000021',
    vehicle: { make: 'تويوتا', model: 'كامري', year: '2023', plate: '8421 HTR' },
    address: 'حي الشاطئ، الدمام',
    lat: 26.4321,
    lng: 50.0987,
    packageId: 'full',
  },
  {
    name: 'نورة العتيبي',
    phone: '+966500000022',
    vehicle: { make: 'هوندا', model: 'أكورد', year: '2021', plate: '3317 NUT' },
    address: 'حي الفيصلية، الدمام',
    lat: 26.4090,
    lng: 50.1040,
    packageId: 'body',
  },
  {
    name: 'محمد القحطاني',
    phone: '+966500000023',
    vehicle: { make: 'لكزس', model: 'ES 350', year: '2024', plate: '1024 LXS' },
    address: 'حي الجلوية، الدمام',
    lat: 26.4240,
    lng: 50.0830,
    packageId: 'full',
  },
]

/* ==========================================================================
   Timing (milliseconds)
   ========================================================================== */

export const OFFER_TTL_MS = 20_000
export const OFFER_CREATE_DELAY_MS = 1_500
export const BOT_ASSIGN_DELAY_MS = 4_500
export const DEMO_OFFER_DELAY_MS = 5_500
export const BOT_ETA_MS = 45_000
export const SELF_ETA_MS = 8 * 60_000
export const BOT_CHECK_INTERVAL_MS = 5_000
export const BOT_FINISH_DELAY_MS = 6_000

export function isSelfInspector(inspector: InspectorProfile | null): boolean {
  return inspector?.id === SELF_INSPECTOR.id
}
