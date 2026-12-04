/**
 * أنواع لوحة الميدان — **مرآة لما يعيده `GET /api/inspector/field`**.
 *
 * نفس مبرّر `types.ts`: `lib/field/types.ts` في مشروع الويب يستورد
 * `server-only` وSupabase، فلا يُستورد في React Native. النوع منسوخ، ومصدر
 * الحقيقة يبقى ملف الويب.
 *
 * ⚠️ الحقول هنا هي **العقد الفعلي** لِما يعيده المسار — وهو مُنتقًى عن قصد
 * (انظر رأس `app/api/inspector/field/route.ts`). فحقل يُضاف إلى الجدول هناك
 * **لا** يصل تلقائيًّا، وهذا مقصود: لا يُقحَم حقل لا يخصّ الفاحص في الحزمة.
 */

export type FieldVehicle = {
  make: string
  model: string
  year: number
  color: string
  mileage: number | null
  plateNumber: string
}

/** طلب متاح في مدن تغطية الفاحص. */
export type FieldOrder = {
  inspectionId: string
  vehicle: FieldVehicle
  city: string
  district: string
  address: string
  services: string[]
  scheduledAt: string
  notes: string
  status: string
}

export type WalletEntryStatus = 'pending' | 'available' | 'requested' | 'paid'

export type WalletEntry = {
  id: string
  inspectionId: string
  vehicleLabel: string
  amount: number
  status: WalletEntryStatus
  completedAt: string
}

export type WalletSummary = {
  netBalance: number
  availableBalance: number
  pendingBalance: number
  requestedBalance: number
  lifetimeTotal: number
  lastPayoutRequestAt: string | null
  entries: WalletEntry[]
}

export type FieldAnalytics = {
  range: 'week' | 'month'
  completed: number
  cancelled: number
  completionRate: number
  averageTurnaroundMinutes: number | null
  approvalRate: number | null
  verifiedInspections: number
}

export type InspectorBadge = {
  key: string
  earnedAt: string
  metricValue: number | null
}

export type FieldTicket = {
  id: string
  subject: string
  status: string
  priority: string
  createdAt: string
}

export type FieldWorkResponse = {
  inspector: {
    name: string | null
    cities: string[]
    coverageLabel: string
    isOnline: boolean
    /** مالك يقف في واجهة الفاحص — بلا تغطية خاصة به. */
    isOwnerView: boolean
  }
  orders: FieldOrder[]
  wallet: WalletSummary
  analytics: FieldAnalytics
  badges: InspectorBadge[]
  tickets: FieldTicket[]
}

/** وصف مختصر للسيارة — نفس `vehicleLabel` في `types.ts`. */
export function fieldVehicleLabel(vehicle: FieldVehicle): string {
  const parts = [vehicle.make, vehicle.model].filter((part) => part && part.trim())
  return parts.length ? parts.join(' ') : 'سيارة'
}
