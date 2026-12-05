'use client'

import { useRef, useState } from 'react'
import { ArrowLeft, CarFront, Check, Clock3, ScanLine, ShieldCheck, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Price } from '@/components/ui/saudi-riyal'
import {
  PACKAGES,
  VEHICLE_MAKES,
  VEHICLE_YEARS,
  formatSAR,
  isVehicleComplete,
} from '@/lib/live/data'
import { buildClientRequest } from '@/lib/live/factory'
import { useLive } from '@/lib/live/live-provider'

export function BookingPanel() {
  const { state, dispatch } = useLive()
  const [touched, setTouched] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const vehicle = state.client.vehicle
  const selected = PACKAGES.find((item) => item.id === state.client.packageId) ?? PACKAGES[0]
  const valid = isVehicleComplete(vehicle)

  const submit = () => {
    setTouched(true)
    if (!valid) return

    dispatch({
      type: 'start-request',
      request: buildClientRequest({ packageId: selected.id, vehicle }),
    })

    rootRef.current?.closest('.live-sheet-body')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const plateInvalid = touched && vehicle.plate.trim().length < 4
  const modelInvalid = touched && vehicle.model.trim().length === 0

  return (
    <div ref={rootRef} className="live-booking">
      <div className="live-sheet-head">
        <div>
          <span className="live-eyebrow">
            <span className="live-dot live-dot--mint" aria-hidden="true" />
            ٥ فاحصين متاحين الآن في الدمام
          </span>
          <h2>اطلب فاحصًا الآن</h2>
          <p>يصل إلى موقع السيارة خلال دقائق، وتستلم التقرير فور انتهاء الفحص.</p>
        </div>
      </div>

      <div className="live-section-label">
        <span>اختر الباقة</span>
        <small>أسعار شاملة الضريبة</small>
      </div>

      <div className="live-packages" role="radiogroup" aria-label="باقة الفحص">
        {PACKAGES.map((pkg) => {
          const active = pkg.id === selected.id
          const Icon = pkg.id === 'full' ? ScanLine : CarFront

          return (
            <button
              key={pkg.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => dispatch({ type: 'set-package', packageId: pkg.id })}
              className={cn('live-package', active && 'is-selected')}
            >
              {pkg.badge && <span className="live-package-badge">{pkg.badge}</span>}
              <span className="live-package-top">
                <span className="live-package-icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className={cn('live-package-check', active && 'is-on')} aria-hidden="true">
                  {active && <Check size={11} strokeWidth={3} />}
                </span>
              </span>

              <strong className="live-package-name">{pkg.name}</strong>
              <span className="live-package-price">
                <b><Price amount={pkg.price} /></b>
              </span>
              <span className="live-package-meta">
                <Clock3 size={11} aria-hidden="true" />
                {pkg.durationMin} دقيقة · {pkg.points} نقطة
              </span>

              <span className="live-package-features">
                {pkg.features.slice(0, 3).map((feature) => (
                  <span key={feature}>
                    <i aria-hidden="true" />
                    {feature}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <div className="live-section-label live-section-label--spaced">
        <span>بيانات المركبة</span>
        <small>تُستخدم في تقرير الفحص</small>
      </div>

      <div className="live-vehicle-grid">
        <label className="live-field">
          <span>الصنع</span>
          <select
            value={vehicle.make}
            onChange={(event) => dispatch({ type: 'set-vehicle', patch: { make: event.target.value } })}
          >
            {VEHICLE_MAKES.map((make) => (
              <option key={make} value={make}>
                {make}
              </option>
            ))}
          </select>
        </label>

        <label className={cn('live-field', modelInvalid && 'is-invalid')}>
          <span>الطراز</span>
          <input
            type="text"
            value={vehicle.model}
            placeholder="كامري"
            autoComplete="off"
            onChange={(event) => dispatch({ type: 'set-vehicle', patch: { model: event.target.value } })}
          />
          {modelInvalid && <small className="live-field-error">أدخل طراز المركبة</small>}
        </label>

        <label className="live-field">
          <span>سنة الصنع</span>
          <select
            value={vehicle.year}
            onChange={(event) => dispatch({ type: 'set-vehicle', patch: { year: event.target.value } })}
          >
            {VEHICLE_YEARS.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>

        <label className={cn('live-field live-field--plate', plateInvalid && 'is-invalid')}>
          <span>رقم اللوحة</span>
          <span className="live-plate-field">
            <input
              type="text"
              dir="ltr"
              value={vehicle.plate}
              placeholder="222 BRT"
              maxLength={12}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                dispatch({
                  type: 'set-vehicle',
                  patch: { plate: event.target.value.toUpperCase() },
                })
              }
            />
            <span className="live-plate-ksa" aria-hidden="true">
              <b>KSA</b>
              <i>السعودية</i>
            </span>
          </span>
          {plateInvalid && <small className="live-field-error">رقم اللوحة غير مكتمل</small>}
        </label>
      </div>

      <button
        type="button"
        className={cn('live-cta', !valid && touched && 'is-invalid')}
        onClick={submit}
      >
        <span className="live-cta-main">
          <Sparkles size={17} aria-hidden="true" />
          طلب فاحص الآن
          <ArrowLeft size={16} aria-hidden="true" />
        </span>
        <span className="live-cta-price">
          <Price amount={selected.price} />
        </span>
      </button>

      <div className="live-assurance">
        <span>
          <ShieldCheck size={13} aria-hidden="true" />
          دفع آمن بعد الفحص
        </span>
        <span aria-hidden="true">·</span>
        <span>إلغاء مجاني قبل وصول الفاحص</span>
      </div>
    </div>
  )
}
