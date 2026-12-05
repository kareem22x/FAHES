'use client'

import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  ShieldCheck,
  Star,
  X,
  XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Price } from '@/components/ui/saudi-riyal'
import { CHECKLIST_ITEMS, formatCountdown, formatSAR } from '@/lib/live/data'
import { useLive } from '@/lib/live/live-provider'
import { downloadInspectionReport } from '@/lib/live/report'
import {
  STATUS_META,
  TRACKER_STEPS,
  checklistProgress,
  isTerminal,
} from '@/lib/live/state-machine'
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
  const text = encodeURIComponent(`مرحبًا، بخصوص طلب الفحص ${reference} عبر فاحص.`)
  return `https://wa.me/${digits}?text=${text}`
}

function StatusRail({ request }: { request: LiveRequest }) {
  const meta = STATUS_META[request.status]
  const cancelled = request.status === 'cancelled'

  return (
    <div className="live-rail" data-tone={request.status}>
      {TRACKER_STEPS.map((step, index) => {
        const done = !cancelled && index < meta.step
        const current = !cancelled && index === meta.step
        const reached = !cancelled && index <= meta.step

        return (
          <div
            key={step.status}
            className={cn('live-rail-step', reached && 'is-reached', current && 'is-current')}
          >
            <span className="live-rail-dot" aria-hidden="true">
              {done ? <Check size={9} strokeWidth={3.4} /> : <i />}
            </span>
            <span className="live-rail-label">{step.label}</span>
            {index < TRACKER_STEPS.length - 1 && (
              <span className={cn('live-rail-line', done && 'is-done')} aria-hidden="true" />
            )}
          </div>
        )
      })}
    </div>
  )
}

function SearchingPanel({ request }: { request: LiveRequest }) {
  const { state } = useLive()

  return (
    <div className="live-searching">
      <div className="live-search-orb" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>
          <ShieldCheck size={20} />
        </span>
      </div>

      <div className="live-searching-copy">
        <strong>نبث طلبك لأقرب الفاحصين</strong>
        <p>سيصلك إشعار فور قبول أول فاحص، عادة خلال أقل من دقيقتين.</p>
      </div>

      <div className="live-searching-fleet">
        <div className="live-avatar-stack" aria-hidden="true">
          {state.fleet.slice(0, 3).map((inspector) => (
            <span key={inspector.id} className="live-avatar live-avatar--sm">
              {initials(inspector.name)}
            </span>
          ))}
        </div>
        <span>
          {formatSAR(state.fleet.length)} فاحصين متاحين · {request.address}
        </span>
      </div>
    </div>
  )
}

function InspectorCard({ request, now }: { request: LiveRequest; now: number }) {
  const { dispatch } = useLive()
  const inspector = request.inspector
  if (!inspector) return null

  const eta = request.etaAt && now > 0 ? Math.max(0, request.etaAt - now) : null
  const arriving = request.status === 'en_route'

  return (
    <div className="live-inspector-card">
      <div className="live-inspector-main">
        <span className="live-avatar live-avatar--lg">{initials(inspector.name)}</span>

        <div className="live-inspector-id">
          <span className="live-inspector-name">
            {inspector.name}
            <i className="live-verified">
              <ShieldCheck size={10} aria-hidden="true" />
              موثّق
            </i>
          </span>
          <span className="live-inspector-rating">
            <Star size={11} fill="currentColor" aria-hidden="true" />
            {inspector.rating.toFixed(1)}
            <small>· {formatSAR(inspector.jobs)} فحص</small>
          </span>
          <span className="live-inspector-car" dir="rtl">
            {inspector.car}
            <b dir="ltr">{request.vehicle.plate}</b>
          </span>
        </div>

        {arriving && eta !== null && (
          <div className="live-eta">
            <small>الوصول خلال</small>
            <b dir="ltr">{formatCountdown(eta)}</b>
            <i>دقيقة</i>
          </div>
        )}

        {request.status === 'inspecting' && (
          <div className="live-eta live-eta--live">
            <small>الحالة</small>
            <b className="live-eta-state">على الموقع</b>
            <i className="live-live-chip">
              <span aria-hidden="true" />
              مباشر
            </i>
          </div>
        )}
      </div>

      <div className="live-inspector-actions">
        <a className="live-action-btn" href={`tel:${inspector.phone}`}>
          <Phone size={14} aria-hidden="true" />
          اتصال
        </a>
        <a
          className="live-action-btn live-action-btn--wa"
          href={whatsappHref(inspector.phone, request.reference)}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={14} aria-hidden="true" />
          واتساب
        </a>
        <button
          type="button"
          className="live-action-btn live-action-btn--ghost"
          onClick={() => dispatch({ type: 'set-sheet', open: false })}
        >
          <MapPin size={14} aria-hidden="true" />
          تتبع على الخريطة
        </button>
      </div>
    </div>
  )
}

function InspectingPanel({ request }: { request: LiveRequest }) {
  const progress = checklistProgress(request.checklist)
  const total = CHECKLIST_ITEMS.length

  return (
    <div className="live-live-provider">
      <div className="live-progress-head">
        <span>بنود الفحص</span>
        <b>
          {formatSAR(progress)} / {formatSAR(total)}
        </b>
      </div>
      <div className="live-progress-track" aria-hidden="true">
        <span style={{ width: `${(progress / total) * 100}%` }} />
      </div>
      <div className="live-live-provider-rows">
        {CHECKLIST_ITEMS.map((item) => {
          const done = request.checklist[item.key]
          return (
            <div key={item.key} className={cn('live-live-provider-row', done && 'is-done')}>
              <span className={cn('live-mini-check', done && 'is-on')} aria-hidden="true">
                {done && <Check size={9} strokeWidth={3.4} />}
              </span>
              <span>{item.label}</span>
              {done && <small>تم</small>}
            </div>
          )
        })}
      </div>
      <p className="live-inline-note">
        <span className="live-dot live-dot--mint" aria-hidden="true" />
        يتم تحديث النتائج مباشرة أثناء الفحص
      </p>
    </div>
  )
}

function CompletedPanel({ request }: { request: LiveRequest }) {
  const { dispatch } = useLive()
  const [rating, setRating] = useState(0)

  return (
    <div className="live-completed">
      <div className="live-completed-head">
        <span className="live-completed-mark" aria-hidden="true">
          <CheckCircle2 size={26} />
        </span>
        <div>
          <strong>اكتمل الفحص بنجاح</strong>
          <p>تقرير {request.vehicle.make} {request.vehicle.model} جاهز للتنزيل.</p>
        </div>
      </div>

      <div className="live-summary-grid">
        <div>
          <span>الباقة</span>
          <strong>{request.packageName}</strong>
        </div>
        <div>
          <span>المبلغ المدفوع</span>
          <strong><Price amount={request.price} /></strong>
        </div>
        <div>
          <span>الفاحص</span>
          <strong>{request.inspector?.name ?? '—'}</strong>
        </div>
        <div>
          <span>رقم الطلب</span>
          <strong dir="ltr">{request.reference}</strong>
        </div>
      </div>

      <button type="button" className="live-secondary-btn" onClick={() => downloadInspectionReport(request)}>
        <Download size={15} aria-hidden="true" />
        تنزيل ملخص الفحص
      </button>

      <div className="live-rating">
        <span>كيف كانت تجربتك؟</span>
        <div className="live-stars" role="group" aria-label="تقييم الفاحص">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`تقييم ${value} من ٥`}
              aria-pressed={rating >= value}
              className={cn('live-star', rating >= value && 'is-on')}
              onClick={() => setRating(value)}
            >
              <Star size={18} fill={rating >= value ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          ))}
        </div>
        {rating > 0 && <small>شكرًا لك، تقييمك يساعدنا على تحسين الخدمة.</small>}
      </div>

      <button type="button" className="live-ghost-btn" onClick={() => dispatch({ type: 'reset' })}>
        <RotateCcw size={14} aria-hidden="true" />
        طلب فحص جديد
      </button>
    </div>
  )
}

function CancelledPanel() {
  const { dispatch } = useLive()

  return (
    <div className="live-cancelled">
      <span className="live-cancelled-mark" aria-hidden="true">
        <XCircle size={26} />
      </span>
      <strong>تم إلغاء الطلب</strong>
      <p>لم يتم خصم أي مبلغ. يمكنك طلب فاحص جديد متى ما أردت.</p>
      <button type="button" className="live-ghost-btn" onClick={() => dispatch({ type: 'reset' })}>
        <RotateCcw size={14} aria-hidden="true" />
        طلب فحص جديد
      </button>
    </div>
  )
}

export function TrackerPanel({ request, now }: { request: LiveRequest; now: number }) {
  const { dispatch } = useLive()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const meta = STATUS_META[request.status]
  const terminal = isTerminal(request.status)
  const canCancel = request.status === 'searching' || request.status === 'en_route'

  return (
    <div className="live-tracker">
      <div className="live-tracker-head">
        <div>
          <span className={cn('live-status-badge', `live-status-badge--${request.status}`)}>
            {request.status === 'searching' && <span className="live-dot live-dot--amber" aria-hidden="true" />}
            {request.status === 'en_route' && <span className="live-dot live-dot--blue" aria-hidden="true" />}
            {request.status === 'inspecting' && <span className="live-dot live-dot--mint" aria-hidden="true" />}
            {meta.label}
          </span>
          <h2>{meta.title}</h2>
          <p>{meta.description}</p>
        </div>
        <span className="live-ref">{request.reference}</span>
      </div>

      <div className="live-tracker-price">
        <span>{request.packageName}</span>
        <b><Price amount={request.price} /></b>
      </div>

      <StatusRail request={request} />

      {request.status === 'searching' && <SearchingPanel request={request} />}
      {request.status === 'en_route' && <InspectorCard request={request} now={now} />}
      {request.status === 'inspecting' && (
        <>
          <InspectorCard request={request} now={now} />
          <InspectingPanel request={request} />
        </>
      )}
      {request.status === 'completed' && <CompletedPanel request={request} />}
      {request.status === 'cancelled' && <CancelledPanel />}

      {!terminal && (
        <div className="live-tracker-foot">
          {canCancel && !confirmCancel && (
            <button
              type="button"
              className="live-text-btn live-text-btn--danger"
              onClick={() => setConfirmCancel(true)}
            >
              <X size={13} aria-hidden="true" />
              إلغاء الطلب
            </button>
          )}

          {canCancel && confirmCancel && (
            <div className="live-cancel-confirm">
              <span>تأكيد الإلغاء؟</span>
              <button
                type="button"
                onClick={() => {
                  setConfirmCancel(false)
                  dispatch({ type: 'cancel', at: Date.now() })
                }}
              >
                نعم، ألغِ
              </button>
              <button type="button" onClick={() => setConfirmCancel(false)}>
                تراجع
              </button>
            </div>
          )}

          <button
            type="button"
            className="live-text-btn"
            onClick={() => dispatch({ type: 'set-sheet', open: false })}
          >
            عرض الخريطة
            <ArrowLeft size={13} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
