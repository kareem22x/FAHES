export const LIVE_ROLES = ['client', 'inspector'] as const
export type LiveRole = (typeof LIVE_ROLES)[number]

export const PACKAGE_IDS = ['full', 'body'] as const
export type PackageId = (typeof PACKAGE_IDS)[number]

export const CHECKLIST_KEYS = [
  'engine',
  'transmission',
  'suspension',
  'electrical',
  'body',
] as const
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number]

export const STATUSES = [
  'searching',
  'en_route',
  'inspecting',
  'completed',
  'cancelled',
] as const
export type LiveStatus = (typeof STATUSES)[number]

export const PHOTO_SLOTS = ['overview', 'odometer', 'damage'] as const
export type PhotoSlot = (typeof PHOTO_SLOTS)[number]

export type InspectionPackage = {
  id: PackageId
  name: string
  price: number
  durationMin: number
  points: number
  tagline: string
  features: readonly string[]
  badge?: string
}

export type Vehicle = {
  make: string
  model: string
  year: string
  plate: string
}

export type InspectorProfile = {
  id: string
  name: string
  phone: string
  rating: number
  jobs: number
  car: string
  lat: number
  lng: number
}

export type GeoPoint = {
  lat: number
  lng: number
}

export type EvidencePhoto = {
  id: string
  slot: PhotoSlot
  label: string
  dataUrl: string
  takenAt: number
  lat: number | null
  lng: number | null
  locationSource: 'gps' | 'request' | 'unknown'
}

export type LiveRequest = {
  id: string
  reference: string
  /** The customer's display name. Demo jobs carry a simulated name. */
  customerName: string
  customerPhone: string
  packageId: PackageId
  packageName: string
  price: number
  vehicle: Vehicle
  address: string
  lat: number
  lng: number
  status: LiveStatus
  inspector: InspectorProfile | null
  checklist: Record<ChecklistKey, boolean>
  photos: EvidencePhoto[]
  createdAt: number
  updatedAt: number
  etaAt: number | null
  completedAt: number | null
  cancelledAt: number | null
  /** True for the inspector's simulated incoming job; hidden from the client tray. */
  isDemo: boolean
}

export type JobOffer = {
  id: string
  requestId: string
  customerName: string
  vehicle: Vehicle
  packageId: PackageId
  packageName: string
  price: number
  address: string
  lat: number
  lng: number
  distanceKm: number
  etaMin: number
  expiresAt: number
}

export type ClientDraft = {
  packageId: PackageId
  vehicle: Vehicle
}

export type LiveState = {
  /** Monotonic revision used to reconcile tabs. */
  rev: number
  role: LiveRole
  fleet: InspectorProfile[]
  request: LiveRequest | null
  offer: JobOffer | null
  client: {
    sheetOpen: boolean
    packageId: PackageId
    vehicle: Vehicle
  }
  inspector: {
    online: boolean
  }
}

export type LiveAction =
  | { type: 'hydrate'; state: PersistedLiveState }
  | { type: 'set-role'; role: LiveRole }
  | { type: 'set-package'; packageId: PackageId }
  | { type: 'set-vehicle'; patch: Partial<Vehicle> }
  | { type: 'set-sheet'; open: boolean }
  | { type: 'set-online'; online: boolean }
  | { type: 'start-request'; request: LiveRequest }
  | { type: 'create-offer'; offer: JobOffer }
  | { type: 'accept-offer'; at: number }
  | { type: 'decline-offer'; at: number }
  | { type: 'expire-offer'; at: number }
  | { type: 'assign-bot'; inspector: InspectorProfile; at: number }
  | { type: 'arrive'; at: number }
  | { type: 'toggle-check'; key: ChecklistKey; at: number }
  | { type: 'bot-check-next'; at: number }
  | { type: 'complete'; at: number }
  | { type: 'cancel'; at: number }
  | { type: 'add-photo'; photo: EvidencePhoto }
  | { type: 'remove-photo'; id: string }
  | { type: 'dismiss-request' }
  | { type: 'reset' }

/**
 * The shared slice persisted for the two-tab preview.
 *
 * Photos are intentionally excluded — see `live-provider.tsx`. So are the role,
 * the customer's draft and the inspector's online flag: those belong to the tab,
 * not to the dispatch.
 */
export type PersistedLiveState = {
  rev: number
  request: Omit<LiveRequest, 'photos'> | null
  offer: JobOffer | null
}
