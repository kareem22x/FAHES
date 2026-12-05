'use client'

import { ArrowLeft, ArrowUp, MapPin, Navigation, Star } from 'lucide-react'
import { Price } from '@/components/ui/saudi-riyal'
import { useClock } from '@/lib/live/clock'
import { formatCountdown, formatSAR, packageById } from '@/lib/live/data'
import { useLive } from '@/lib/live/live-provider'
import { STATUS_META } from '@/lib/live/state-machine'
import type { LiveRequest } from '@/lib/live/types'
import { BookingPanel } from './booking-panel'
import { BottomSheet } from './bottom-sheet'
import { TrackerPanel } from './tracker-panel'

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}

/**
 * The one-line tracker that replaces the sheet when the customer dismisses it.
 *
 * It has to be a button rather than a div: the whole card is the affordance that
 * brings the sheet back, and nesting a "details" button inside a clickable card
 * would leave a dead region that looks alive.
 */
function MiniTracker({ request, now }: { request: LiveRequest; now: number }) {
  const { dispatch } = useLive()
  const meta = STATUS_META[request.status]
  const inspector = request.inspector
  const eta = request.etaAt && now > 0 ? Math.max(0, request.etaAt - now) : null

  const subtitle = inspector
    ? `${inspector.car}`
    : request.status === 'completed'
      ? `${request.packageName} · ${request.reference}`
      : request.address

  return (
    <button
      type="button"
      className="live-mini"
      data-status={request.status}
      onClick={() => dispatch({ type: 'set-sheet', open: true })}
      aria-label="فتح تفاصيل الطلب"
    >
      <span className="live-mini-avatar">
        {inspector ? initials(inspector.name) : <Navigation size={16} aria-hidden="true" />}
      </span>

      <span className="live-mini-copy">
        <span className="live-mini-status">
          <i aria-hidden="true" />
          {meta.label}
        </span>
        <strong>{inspector ? inspector.name : meta.title}</strong>
        <small>{subtitle}</small>
      </span>

      {eta !== null ? (
        <span className="live-mini-eta">
          <b dir="ltr">{formatCountdown(eta)}</b>
          <small>دقيقة</small>
        </span>
      ) : (
        <span className="live-mini-arrow" aria-hidden="true">
          <ArrowUp size={15} />
        </span>
      )}
    </button>
  )
}

/**
 * The customer stage: a full-bleed map, one floating status chip, and the sheet.
 *
 * A demo job belongs to the inspector preview, so it is filtered out here even
 * though both roles share one state object. Without that filter, opening the app
 * in two tabs would show the inspector's simulated customer to the real client.
 */
export function ClientView() {
  const { state, dispatch } = useLive()
  const now = useClock(1000)

  const request = state.request && !state.request.isDemo ? state.request : null
  const sheetOpen = state.client.sheetOpen
  const selected = packageById(state.client.packageId)

  const averageRating =
    state.fleet.reduce((total, inspector) => total + inspector.rating, 0) / state.fleet.length

  return (
    <>
      <div className="live-nearby">
        <span className="live-nearby-radar" aria-hidden="true">
          <i />
        </span>
        <div>
          <strong>{formatSAR(state.fleet.length)} فاحصين قريبين</strong>
          <small>
            <MapPin size={10} aria-hidden="true" />
            الدمام · حي الفيصلية
          </small>
        </div>
        <span className="live-nearby-rating">
          <Star size={10} fill="currentColor" aria-hidden="true" />
          {formatSAR(Number(averageRating.toFixed(1)))}
        </span>
      </div>

      {!sheetOpen && !request && (
        <button
          type="button"
          className="live-fab"
          onClick={() => dispatch({ type: 'set-sheet', open: true })}
        >
          <span className="live-fab-icon" aria-hidden="true">
            <Navigation size={17} />
          </span>
          <span className="live-fab-copy">
            <b>اطلب فاحصًا الآن</b>
            <small>فحص شامل · <Price amount={selected.price} /></small>
          </span>
          <ArrowLeft size={17} aria-hidden="true" />
        </button>
      )}

      {!sheetOpen && request && <MiniTracker request={request} now={now} />}

      <BottomSheet
        open={sheetOpen}
        onClose={() => dispatch({ type: 'set-sheet', open: false })}
        label={request ? 'تتبع طلب الفحص' : 'طلب فحص جديد'}
      >
        {request ? <TrackerPanel request={request} now={now} /> : <BookingPanel />}
      </BottomSheet>
    </>
  )
}
