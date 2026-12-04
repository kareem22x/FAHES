import {
  DEMO_ADDRESS,
  DEMO_CUSTOMERS,
  DEMO_ORIGIN,
  OFFER_TTL_MS,
  SELF_LOCATION,
  distanceKm,
  packageById,
} from './data'
import type { JobOffer, LiveRequest, Vehicle } from './types'

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function reference(): string {
  return `FH-${Date.now().toString(36).slice(-6).toUpperCase()}`
}

function emptyChecklist(): LiveRequest['checklist'] {
  return {
    engine: false,
    transmission: false,
    suspension: false,
    electrical: false,
    body: false,
  }
}

export function buildClientRequest(input: {
  packageId: LiveRequest['packageId']
  vehicle: Vehicle
  now?: number
}): LiveRequest {
  const now = input.now ?? Date.now()
  const pkg = packageById(input.packageId)

  return {
    id: uid('req'),
    reference: reference(),
    customerName: 'عبدالله الشمري',
    customerPhone: '+966500000000',
    packageId: pkg.id,
    packageName: pkg.name,
    price: pkg.price,
    vehicle: { ...input.vehicle },
    address: DEMO_ADDRESS,
    lat: DEMO_ORIGIN.lat,
    lng: DEMO_ORIGIN.lng,
    status: 'searching',
    inspector: null,
    checklist: emptyChecklist(),
    photos: [],
    createdAt: now,
    updatedAt: now,
    etaAt: null,
    completedAt: null,
    cancelledAt: null,
    isDemo: false,
  }
}

/** A simulated customer job, so the inspector screen can be demonstrated alone. */
export function buildDemoRequest(now = Date.now()): LiveRequest {
  const customer = DEMO_CUSTOMERS[Math.floor(Math.random() * DEMO_CUSTOMERS.length)]
  const pkg = packageById(customer.packageId)

  return {
    id: uid('demo'),
    reference: reference(),
    customerName: customer.name,
    customerPhone: customer.phone,
    packageId: pkg.id,
    packageName: pkg.name,
    price: pkg.price,
    vehicle: { ...customer.vehicle },
    address: customer.address,
    lat: customer.lat,
    lng: customer.lng,
    status: 'searching',
    inspector: null,
    checklist: emptyChecklist(),
    photos: [],
    createdAt: now,
    updatedAt: now,
    etaAt: null,
    completedAt: null,
    cancelledAt: null,
    isDemo: true,
  }
}

export function buildOffer(request: LiveRequest, now = Date.now()): JobOffer {
  // The offer is addressed to the signed-in inspector, so the distance is from
  // their demo position — not from whichever bot happens to be nearest.
  const target = { lat: request.lat, lng: request.lng }
  const distance = distanceKm(SELF_LOCATION, target)
  const etaMin = Math.max(4, Math.round((distance / 25) * 60))

  return {
    id: uid('offer'),
    requestId: request.id,
    customerName: request.customerName,
    vehicle: { ...request.vehicle },
    packageId: request.packageId,
    packageName: request.packageName,
    price: request.price,
    address: request.address,
    lat: request.lat,
    lng: request.lng,
    distanceKm: Math.max(0.4, Math.round(distance * 10) / 10),
    etaMin,
    expiresAt: now + OFFER_TTL_MS,
  }
}
