'use client'

import { AnimatePresence, motion } from 'motion/react'
import { Check, MapPin, Navigation, Wallet, X } from 'lucide-react'
import { Price } from '@/components/ui/saudi-riyal'
import { useClock } from '@/lib/live/clock'
import { OFFER_TTL_MS } from '@/lib/live/data'
import { useLive } from '@/lib/live/live-provider'
import { formatSAR } from '@/lib/live/data'

const RING_RADIUS = 30
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

export function OfferModal() {
  const { state, dispatch } = useLive()
  const now = useClock(100)
  const offer = state.role === 'inspector' ? state.offer : null

  const remaining = offer && now > 0 ? Math.max(0, offer.expiresAt - now) : OFFER_TTL_MS
  const ratio = remaining / OFFER_TTL_MS
  const seconds = Math.ceil(remaining / 1000)
  const tone = seconds <= 5 ? 'danger' : seconds <= 10 ? 'amber' : 'mint'

  return (
    <AnimatePresence>
      {offer && (
        <motion.div
          className="live-offer-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="طلب فحص جديد"
        >
          <motion.div
            className="live-offer-card"
            initial={{ y: 34, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 24, scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
          >
            <div className="live-offer-head">
              <span className="live-offer-live">
                <span aria-hidden="true" />
                طلب جديد
              </span>
              <span className="live-offer-tag">فاحص لايف</span>
            </div>

            <div className="live-offer-timer" data-tone={tone}>
              <svg viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
                <circle cx="38" cy="38" r={RING_RADIUS} className="live-offer-ring-track" />
                <circle
                  cx="38"
                  cy="38"
                  r={RING_RADIUS}
                  className="live-offer-ring-value"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={RING_CIRCUMFERENCE * (1 - ratio)}
                  transform="rotate(-90 38 38)"
                />
              </svg>
              <span className="live-offer-seconds">
                <b>{seconds}</b>
                <small>ثانية</small>
              </span>
            </div>

            <div className="live-offer-title">
              <span>{offer.packageName}</span>
              <h2>
                {offer.vehicle.make} {offer.vehicle.model}
                <small>· {offer.vehicle.year}</small>
              </h2>
              <span className="live-offer-plate" dir="ltr">
                {offer.vehicle.plate}
              </span>
            </div>

            <div className="live-offer-meta">
              <div>
                <Navigation size={14} aria-hidden="true" />
                <span>المسافة</span>
                <strong>{offer.distanceKm} كم</strong>
              </div>
              <div>
                <Wallet size={14} aria-hidden="true" />
                <span>قيمة الطلب</span>
                <strong><Price amount={offer.price} /></strong>
              </div>
              <div className="live-offer-meta-wide">
                <MapPin size={14} aria-hidden="true" />
                <span>الموقع</span>
                <strong>{offer.address}</strong>
              </div>
            </div>

            <div className="live-offer-actions">
              <button
                type="button"
                className="live-offer-accept"
                onClick={() => {
                  try {
                    navigator.vibrate?.(25)
                  } catch {
                    // Haptics are a bonus, never a requirement.
                  }
                  dispatch({ type: 'accept-offer', at: Date.now() })
                }}
              >
                <Check size={18} strokeWidth={3} aria-hidden="true" />
                قبول الطلب
              </button>
              <button
                type="button"
                className="live-offer-decline"
                onClick={() => dispatch({ type: 'decline-offer', at: Date.now() })}
              >
                <X size={15} aria-hidden="true" />
                تجاهل
              </button>
            </div>

            <p className="live-offer-note">القبول يثبّت الطلب باسمك، ويُغلق أمام بقية الفاحصين.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
