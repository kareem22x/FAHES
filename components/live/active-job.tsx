'use client'

import {
  Camera,
  Check,
  CheckCircle2,
  Info,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Price } from '@/components/ui/saudi-riyal'
import { useClock } from '@/lib/live/clock'
import {
  CHECKLIST_ITEMS,
  PHOTO_SLOTS,
  SELF_LOCATION,
  distanceKm,
  formatCountdown,
  formatSAR,
  type PhotoSlotDefinition,
} from '@/lib/live/data'
import { useLive } from '@/lib/live/live-provider'
import { checklistProgress, isChecklistComplete } from '@/lib/live/state-machine'
import type { LiveRequest } from '@/lib/live/types'

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}

function whatsappHref(phone: string, reference: string): string {
  const digits = phone.replace(/\D/g, '')
  const text = encodeURIComponent(`مرحبًا، أنا فاحصك بخصوص الطلب ${reference}. وصلت إلى الموقع.`)
  return `https://wa.me/${digits}?text=${text}`
}

function directionsHref(request: LiveRequest): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${request.lat},${request.lng}&travelmode=driving`
}

export function ActiveJob({
  request,
  onCapture,
}: {
  request: LiveRequest
  /** Opens the frame-level camera; the panel itself must not trap the overlay. */
  onCapture: (slot: PhotoSlotDefinition) => void
}) {
  const { dispatch } = useLive()
  const now = useClock(1000)

  const enRoute = request.status === 'en_route'
  const inspecting = request.status === 'inspecting'
  const eta = request.etaAt && now > 0 ? Math.max(0, request.etaAt - now) : null
  const distance = distanceKm(SELF_LOCATION, { lat: request.lat, lng: request.lng })
  const progress = checklistProgress(request.checklist)
  const total = CHECKLIST_ITEMS.length

  const requiredSlots = PHOTO_SLOTS.filter((slot) => slot.required)
  const photosReady = requiredSlots.every((slot) =>
    request.photos.some((photo) => photo.slot === slot.slot),
  )
  const ready = isChecklistComplete(request.checklist) && photosReady

  const latestPhoto = (slot: PhotoSlotDefinition) =>
    [...request.photos].reverse().find((photo) => photo.slot === slot.slot)

  return (
    <div className="live-dock live-job-dock">
      <div className="live-dock-head">
        <div>
          <span className="live-eyebrow">
            <span className="live-dot live-dot--blue" aria-hidden="true" />
            الطلب الحالي · {request.reference}
          </span>
          <h2>{enRoute ? 'في الطريق إلى العميل' : 'جاري فحص المركبة'}</h2>
        </div>
        <span className="live-job-fee">
          <small>قيمة الطلب</small>
          <b><Price amount={request.price} /></b>
        </span>
      </div>

      <div className="live-client-card">
        <span className="live-avatar live-avatar--lg">{initials(request.customerName)}</span>
        <div className="live-client-id">
          <strong>{request.customerName}</strong>
          <span>
            {request.vehicle.make} {request.vehicle.model} {request.vehicle.year}
            <b dir="ltr">{request.vehicle.plate}</b>
          </span>
          <span className="live-client-address">
            <MapPin size={11} aria-hidden="true" />
            {request.address}
          </span>
        </div>

        <div className="live-client-actions">
          <a href={`tel:${request.customerPhone}`} aria-label="اتصال بالعميل">
            <Phone size={15} aria-hidden="true" />
          </a>
          <a
            href={whatsappHref(request.customerPhone, request.reference)}
            target="_blank"
            rel="noreferrer"
            aria-label="مراسلة العميل على واتساب"
          >
            <MessageCircle size={15} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className={cn('live-route-card', enRoute ? 'is-active' : 'is-done')}>
        <div className="live-route-line">
          <span className="live-route-icon" aria-hidden="true">
            <Navigation size={16} />
          </span>
          <div>
            <strong>
              {enRoute
                ? eta !== null
                  ? `الوصول خلال ${formatCountdown(eta)}`
                  : 'احسب المسار إلى العميل'
                : 'أنت في موقع العميل'}
            </strong>
            <span>
              {distance.toFixed(1)} كم · {enRoute ? 'حسب حركة المرور الآن' : request.address}
            </span>
          </div>
        </div>

        {enRoute ? (
          <a href={directionsHref(request)} target="_blank" rel="noreferrer" className="live-route-go">
            بدء الملاحة
          </a>
        ) : (
          <span className="live-route-done">
            <Check size={13} aria-hidden="true" />
            وصلت
          </span>
        )}
      </div>

      <div className="live-job-section">
        <div className="live-progress-head">
          <span>قائمة الفحص</span>
          <b>
            {formatSAR(progress)} / {formatSAR(total)}
          </b>
        </div>
        <div className="live-progress-track" aria-hidden="true">
          <span style={{ width: `${(progress / total) * 100}%` }} />
        </div>

        <div className="live-checklist">
          {CHECKLIST_ITEMS.map((item) => {
            const done = request.checklist[item.key]
            return (
              <button
                key={item.key}
                type="button"
                className={cn('live-check-row', done && 'is-done')}
                disabled={!inspecting}
                aria-pressed={done}
                onClick={() => dispatch({ type: 'toggle-check', key: item.key, at: Date.now() })}
              >
                <span className={cn('live-check-box', done && 'is-on')} aria-hidden="true">
                  {done && <Check size={11} strokeWidth={3.4} />}
                </span>
                <span className="live-check-copy">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
                <span className="live-check-state">{done ? 'تم' : inspecting ? 'تحديد' : 'لاحقًا'}</span>
              </button>
            )
          })}
        </div>

        {enRoute && (
          <p className="live-inline-note">
            <Info size={12} aria-hidden="true" />
            تفتح قائمة الفحص بعد تأكيد الوصول إلى الموقع.
          </p>
        )}
      </div>

      <div className="live-job-section">
        <div className="live-progress-head">
          <span>صور التوثيق</span>
          <b className={cn(photosReady && 'is-mint')}>
            {formatSAR(request.photos.length)} / {formatSAR(PHOTO_SLOTS.length)}
          </b>
        </div>
        <p className="live-section-hint">
          تُختم كل صورة تلقائيًا بالموقع الجغرافي والوقت ورقم الطلب.
        </p>

        <div className="live-evidence-grid">
          {PHOTO_SLOTS.map((slot) => {
            const photo = latestPhoto(slot)

            return (
              <div key={slot.slot} className={cn('live-evidence-item', photo && 'is-done')}>
                <button
                  type="button"
                  className="live-evidence-tile"
                  disabled={!inspecting}
                  onClick={() => onCapture(slot)}
                >
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- data URL, never optimized by the image proxy
                    <img src={photo.dataUrl} alt={photo.label} />
                  ) : (
                    <span className="live-evidence-empty">
                      <Camera size={18} aria-hidden="true" />
                    </span>
                  )}
                  <span className="live-evidence-label">
                    {photo ? (
                      <>
                        <ShieldCheck size={10} aria-hidden="true" />
                        موثّقة
                      </>
                    ) : (
                      slot.label
                    )}
                  </span>
                  {slot.required && !photo && <span className="live-evidence-required">مطلوبة</span>}
                </button>

                {photo && (
                  <button
                    type="button"
                    className="live-evidence-remove"
                    aria-label={`حذف صورة ${slot.label}`}
                    onClick={() => dispatch({ type: 'remove-photo', id: photo.id })}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="live-job-foot">
        {enRoute ? (
          <button
            type="button"
            className="live-cta live-cta--compact"
            onClick={() => dispatch({ type: 'arrive', at: Date.now() })}
          >
            <Navigation size={16} aria-hidden="true" />
            وصلت إلى موقع السيارة
          </button>
        ) : (
          <>
            <button
              type="button"
              className="live-cta live-cta--compact"
              disabled={!ready}
              onClick={() => dispatch({ type: 'complete', at: Date.now() })}
            >
              <CheckCircle2 size={17} aria-hidden="true" />
              إنهاء الفحص وإرسال التقرير
            </button>
            <p className="live-ready-hint">
              {ready
                ? 'كل البنود مكتملة والصور المطلوبة مرفقة.'
                : `المتبقي: ${formatSAR(total - progress)} بند${photosReady ? '' : ' · صورتان مطلوبتان'}`}
            </p>
          </>
        )}
      </div>

      <div className="live-job-trust">
        <span>
          <Star size={11} fill="currentColor" aria-hidden="true" />
          التقييم ٤٫٩
        </span>
        <span aria-hidden="true">·</span>
        <span>محفوظ في سجل الفحص</span>
      </div>
    </div>
  )
}
