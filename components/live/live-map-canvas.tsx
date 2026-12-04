'use client'

/*
 * Leaflet's own stylesheet is unlayered third-party CSS, so the overrides in
 * `app/live/live.css` must be imported immediately after it. Keeping the pair
 * in this module makes the order a property of the bundle rather than of the
 * global stylesheet graph.
 */
import 'leaflet/dist/leaflet.css'
import '@/app/live/live.css'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import { Minus, Plus } from 'lucide-react'
import { useClock } from '@/lib/live/clock'
import {
  BOT_ETA_MS,
  DEMO_CUSTOMERS,
  DEMO_ORIGIN,
  SELF_ETA_MS,
  SELF_LOCATION,
  alongRoute,
  isSelfInspector,
  packageById,
} from '@/lib/live/data'
import { tileSourceFor } from '@/lib/maps/tiles'
import type { GeoPoint, InspectorProfile, JobOffer, LiveRequest, LiveRole } from '@/lib/live/types'

export type LiveMapProps = {
  role: LiveRole
  request: LiveRequest | null
  offer: JobOffer | null
  fleet: readonly InspectorProfile[]
}

const ZOOM = 14

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}

const PICKUP_SVG =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-5h6v5"/></svg>'

const iconCache = new Map<string, L.DivIcon>()

function clientIcon(kind: 'client' | 'pickup'): L.DivIcon {
  const key = `client:${kind}`
  const cached = iconCache.get(key)
  if (cached) return cached

  const html =
    kind === 'client'
      ? '<span class="live-pin-radar" aria-hidden="true"><i></i><i></i><i></i></span><span class="live-pin live-pin--client"><i></i></span>'
      : `<span class="live-pin live-pin--pickup">${PICKUP_SVG}</span>`

  const icon = L.divIcon({
    className: 'live-pin-anchor',
    html,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  })
  iconCache.set(key, icon)
  return icon
}

function inspectorIcon(options: {
  name: string
  assigned: boolean
  self: boolean
  dimmed: boolean
}): L.DivIcon {
  const key = `inspector:${options.name}:${options.assigned ? 1 : 0}:${options.self ? 1 : 0}:${options.dimmed ? 1 : 0}`
  const cached = iconCache.get(key)
  if (cached) return cached

  const classes = [
    'live-pin',
    'live-pin--inspector',
    options.assigned ? 'is-assigned' : '',
    options.self ? 'is-self' : '',
    options.dimmed ? 'is-dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const icon = L.divIcon({
    className: 'live-pin-anchor',
    html: `<span class="${classes}"><span class="live-pin-initials">${escapeHtml(initials(options.name))}</span></span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  })
  iconCache.set(key, icon)
  return icon
}

function demandIcon(price: number): L.DivIcon {
  const key = `demand:${price}`
  const cached = iconCache.get(key)
  if (cached) return cached

  const icon = L.divIcon({
    className: 'live-pin-anchor',
    html: `<span class="live-pin live-pin--demand"><span>${escapeHtml(String(price))}</span></span>`,
    iconSize: [56, 26],
    iconAnchor: [28, 13],
  })
  iconCache.set(key, icon)
  return icon
}

/**
 * Moves the camera only when the *situation* changes — role, request id, or
 * status — never on the per-second tick that moves the ETA marker. Re-fitting
 * on every tick would fight the operator's own panning.
 */
function Camera({
  points,
  viewKey,
  enabled,
}: {
  points: readonly GeoPoint[]
  viewKey: string
  enabled: boolean
}) {
  const map = useMap()
  const lastKey = useRef('')

  useEffect(() => {
    if (!enabled) return
    if (lastKey.current === viewKey) return
    lastKey.current = viewKey

    const latLngs = points.map((point) => [point.lat, point.lng] as [number, number])
    if (latLngs.length === 0) return
    if (latLngs.length === 1) {
      map.flyTo(latLngs[0], ZOOM, { duration: 0.65 })
      return
    }

    map.flyToBounds(L.latLngBounds(latLngs), {
      paddingTopLeft: [38, 118],
      paddingBottomRight: [38, 330],
      maxZoom: 15,
      duration: 0.7,
    })
  }, [map, points, viewKey, enabled])

  return null
}

function MapControls() {
  const map = useMap()

  return (
    <div className="live-map-controls">
      <button type="button" onClick={() => map.zoomIn()} aria-label="تكبير الخريطة">
        <Plus size={16} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => map.zoomOut()} aria-label="تصغير الخريطة">
        <Minus size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

export default function LiveMapCanvas({ role, request, offer, fleet }: LiveMapProps) {
  const now = useClock(1000)
  const source = tileSourceFor('dark')

  const clientPoint: GeoPoint = request
    ? { lat: request.lat, lng: request.lng }
    : offer
      ? { lat: offer.lat, lng: offer.lng }
      : DEMO_ORIGIN

  const assigned = request?.inspector ?? null
  const selfAssigned = isSelfInspector(assigned)

  const routeOrigin: GeoPoint | null = assigned
    ? selfAssigned
      ? SELF_LOCATION
      : { lat: assigned.lat, lng: assigned.lng }
    : null

  let progress = 0
  if (request && assigned) {
    if (request.status === 'en_route' && request.etaAt) {
      const total = selfAssigned ? SELF_ETA_MS : BOT_ETA_MS
      progress = Math.min(1, Math.max(0, 1 - (request.etaAt - now) / total))
    } else if (request.status === 'inspecting' || request.status === 'completed') {
      progress = 1
    }
  }

  const assignedPoint =
    routeOrigin && (request?.status === 'en_route' || progress > 0)
      ? alongRoute(routeOrigin, clientPoint, progress)
      : routeOrigin

  const route: [number, number][] | null =
    routeOrigin && request && request.status === 'en_route'
      ? [
          [routeOrigin.lat, routeOrigin.lng],
          [clientPoint.lat, clientPoint.lng],
        ]
      : role === 'inspector' && offer
        ? [
            [SELF_LOCATION.lat, SELF_LOCATION.lng],
            [offer.lat, offer.lng],
          ]
        : null

  const showClient = role === 'client' || Boolean(request) || Boolean(offer)

  const showFleet = role === 'client' || (!request && !offer)

  const showSelf = role === 'inspector'
  const selfPoint =
    role === 'inspector' && selfAssigned && assignedPoint ? assignedPoint : SELF_LOCATION

  const points: GeoPoint[] = []
  if (role === 'inspector') {
    points.push(selfPoint)
    if (request || offer) points.push(clientPoint)
    if (!request && !offer) {
      for (const customer of DEMO_CUSTOMERS) points.push({ lat: customer.lat, lng: customer.lng })
    }
  } else {
    points.push(clientPoint)
    for (const inspector of fleet) points.push({ lat: inspector.lat, lng: inspector.lng })
    if (assigned && assignedPoint) points.push(assignedPoint)
  }

  const viewKey = `${role}:${request?.id ?? offer?.id ?? 'idle'}:${request?.status ?? ''}:${assigned?.id ?? ''}`

  return (
    <div className="live-map-root" data-role={role}>
      <MapContainer
        className="live-map-canvas"
        center={[DEMO_ORIGIN.lat, DEMO_ORIGIN.lng]}
        zoom={ZOOM}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom={false}
        doubleClickZoom
        touchZoom
        zoomSnap={0.5}
      >
        <TileLayer
          key={source.url}
          url={source.url}
          attribution={source.attribution}
          subdomains={[...source.subdomains]}
          maxZoom={source.maxZoom}
        />
        {source.labelsUrl && (
          <TileLayer key={source.labelsUrl} url={source.labelsUrl} maxZoom={source.maxZoom} />
        )}

        {route && (
          <>
            <Polyline
              positions={route}
              pathOptions={{ color: '#6aa8ff', weight: 14, opacity: 0.12, lineCap: 'round' }}
              interactive={false}
            />
            <Polyline
              positions={route}
              pathOptions={{
                color: '#8ec4ff',
                weight: 3.5,
                opacity: 0.95,
                dashArray: '1 9',
                lineCap: 'round',
              }}
              interactive={false}
            />
          </>
        )}

        {showClient && (
          <Marker
            position={[clientPoint.lat, clientPoint.lng]}
            icon={clientIcon(role === 'client' ? 'client' : 'pickup')}
            title={role === 'client' ? 'موقعك' : 'موقع العميل'}
            zIndexOffset={500}
            interactive={false}
          />
        )}

        {showFleet &&
          fleet.map((inspector) => {
            const isAssigned = assigned?.id === inspector.id
            const position = isAssigned && assignedPoint ? assignedPoint : inspector
            return (
              <Marker
                key={inspector.id}
                position={[position.lat, position.lng]}
                icon={inspectorIcon({
                  name: inspector.name,
                  assigned: isAssigned,
                  self: false,
                  dimmed:
                    role === 'client' &&
                    Boolean(request) &&
                    request?.status !== 'searching' &&
                    !isAssigned,
                })}
                title={inspector.name}
                zIndexOffset={isAssigned ? 800 : 100}
                interactive={false}
              />
            )
          })}

        {role === 'client' && assigned && selfAssigned && assignedPoint && (
          <Marker
            position={[assignedPoint.lat, assignedPoint.lng]}
            icon={inspectorIcon({ name: assigned.name, assigned: true, self: false, dimmed: false })}
            title={assigned.name}
            zIndexOffset={800}
            interactive={false}
          />
        )}

        {showSelf && (
          <Marker
            position={[selfPoint.lat, selfPoint.lng]}
            icon={inspectorIcon({
              name: 'أنت',
              assigned: selfAssigned,
              self: true,
              dimmed: false,
            })}
            title="موقعك"
            zIndexOffset={900}
            interactive={false}
          />
        )}

        {role === 'inspector' &&
          !request &&
          !offer &&
          DEMO_CUSTOMERS.map((customer) => (
            <Marker
              key={customer.name}
              position={[customer.lat, customer.lng]}
              icon={demandIcon(packageById(customer.packageId).price)}
              title={`طلب ${customer.address}`}
              interactive={false}
            />
          ))}

        <Camera points={points} viewKey={viewKey} enabled />
        <MapControls />
      </MapContainer>

      <div className="live-map-attribution">
        <a href="https://www.esri.com/" target="_blank" rel="noreferrer">
          Esri
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
      </div>
    </div>
  )
}
