'use client'

import {
  CheckCircle2,
  Download,
  MapPin,
  Power,
  Radar,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Price } from '@/components/ui/saudi-riyal'
import {
  CHECKLIST_ITEMS,
  SELF_INSPECTOR,
  formatSAR,
  type PhotoSlotDefinition,
} from '@/lib/live/data'
import { buildDemoRequest, buildOffer } from '@/lib/live/factory'
import { useLive } from '@/lib/live/live-provider'
import { downloadInspectionReport } from '@/lib/live/report'
import { checklistProgress, isTerminal } from '@/lib/live/state-machine'
import type { LiveRequest } from '@/lib/live/types'
import { ActiveJob } from './active-job'

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
}

function IdentityCard() {
  const { state, dispatch } = useLive()
  const online = state.inspector.online

  return (
    <div className="live-inspector-top">
      <div className="live-inspector-self">
        <span className="live-avatar live-avatar--lg live-avatar--self">
          {initials(SELF_INSPECTOR.name)}
        </span>
        <div>
          <strong>
            {SELF_INSPECTOR.name}
            <i className="live-verified">
              <ShieldCheck size={10} aria-hidden="true" />
              موثّق
            </i>
          </strong>
          <span className="live-inspector-rating">
            <Star size={11} fill="currentColor" aria-hidden="true" />
            {formatSAR(SELF_INSPECTOR.rating)}
            <small>· {formatSAR(SELF_INSPECTOR.jobs)} فحص</small>
          </span>
        </div>
      </div>

      <div className="live-inspector-controls">
        {state.offer && (
          <span className="live-self-alert">
            <i aria-hidden="true" />
            عرض جديد
          </span>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={online}
          aria-label="استقبال طلبات الفحص"
          className={cn('live-online-toggle', online && 'is-on')}
          onClick={() => dispatch({ type: 'set-online', online: !online })}
        >
          <span>{online ? 'متصل' : 'غير متصل'}</span>
          <span className="live-online-track" aria-hidden="true">
            <i />
          </span>
        </button>
      </div>
    </div>
  )
}

function IdleDock() {
  const { state, dispatch } = useLive()
  const online = state.inspector.online

  // One tap for a live demo without waiting out the provider's five-second
  // timer. Both actions are dispatched together so the offer is on screen in
  // the same frame as the request it belongs to.
  const simulate = () => {
    const request = buildDemoRequest()
    dispatch({ type: 'start-request', request })
    dispatch({ type: 'create-offer', offer: buildOffer(request) })
  }

  return (
    <div className="live-dock live-idle-dock">
      {online ? (
        <>
          <div className="live-idle-head">
            <div className="live-idle-radar" aria-hidden="true">
              <i />
              <i />
              <i />
              <span>
                <Radar size={20} />
              </span>
            </div>
            <div>
              <span className="live-eyebrow">
                <span className="live-dot live-dot--mint" aria-hidden="true" />
                أنت متصل الآن
              </span>
              <h2>جاهز لاستقبال الطلبات</h2>
              <p>نرسل لك أقرب طلب فحص في الدمام. تظهر تفاصيل الطلب مع عدّاد عشرين ثانية.</p>
            </div>
          </div>

          <div className="live-idle-stats">
            <div>
              <strong>٠</strong>
              <span>طلبات اليوم</span>
            </div>
            <div>
              <strong>{formatSAR(SELF_INSPECTOR.rating)}</strong>
              <span>تقييمك</span>
            </div>
            <div>
              <strong>{formatSAR(SELF_INSPECTOR.jobs)}</strong>
              <span>فحص منجز</span>
            </div>
          </div>

          <button type="button" className="live-secondary-btn" onClick={simulate}>
            <Sparkles size={15} aria-hidden="true" />
            استلام طلب تجريبي الآن
          </button>
        </>
      ) : (
        <div className="live-offline">
          <span className="live-offline-mark" aria-hidden="true">
            <Power size={22} />
          </span>
          <h2>أنت غير متصل</h2>
          <p>فعّل الاستقبال لتصلك طلبات الفحص القريبة منك، وتبدأ في استلام الأجور.</p>
          <button
            type="button"
            className="live-cta live-cta--compact"
            onClick={() => dispatch({ type: 'set-online', online: true })}
          >
            <ShieldCheck size={17} aria-hidden="true" />
            ابدأ استقبال الطلبات
          </button>
        </div>
      )}

      <p className="live-idle-note">
        <MapPin size={11} aria-hidden="true" />
        موقعك الحالي: الدمام · حي الشاطئ
      </p>
    </div>
  )
}

function FinishedJob({ request }: { request: LiveRequest }) {
  const { dispatch } = useLive()
  const completed = request.status === 'completed'
  const done = checklistProgress(request.checklist)
  const total = CHECKLIST_ITEMS.length

  return (
    <div className="live-dock live-finished-dock">
      <span className={cn('live-finished-mark', completed ? 'is-ok' : 'is-cancelled')} aria-hidden="true">
        {completed ? <CheckCircle2 size={26} /> : <XCircle size={26} />}
      </span>

      <h2>{completed ? 'أُرسل تقرير الفحص' : 'أُلغي الطلب'}</h2>
      <p>
        {completed
          ? `أنهيت طلب ${request.reference} وأرسل التقرير إلى ${request.customerName}.`
          : `أُلغي الطلب ${request.reference}، ولم يُحتسب له أي مبلغ.`}
      </p>

      <div className="live-finished-grid">
        <div>
          <span>العميل</span>
          <strong>{request.customerName}</strong>
        </div>
        <div>
          <span>قيمة الطلب</span>
          <strong><Price amount={request.price} /></strong>
        </div>
        <div>
          <span>المركبة</span>
          <strong>
            {request.vehicle.make} {request.vehicle.model}
          </strong>
        </div>
        <div>
          <span>بنود الفحص</span>
          <strong>
            {formatSAR(done)} / {formatSAR(total)}
          </strong>
        </div>
      </div>

      {completed && (
        <button
          type="button"
          className="live-secondary-btn"
          onClick={() => downloadInspectionReport(request)}
        >
          <Download size={15} aria-hidden="true" />
          تنزيل نسخة من التقرير
        </button>
      )}

      <button
        type="button"
        className="live-cta live-cta--compact"
        onClick={() => dispatch({ type: 'dismiss-request' })}
      >
        <RotateCcw size={16} aria-hidden="true" />
        العودة لاستقبال الطلبات
      </button>
    </div>
  )
}

/**
 * The inspector stage.
 *
 * The online switch lives in a floating identity card rather than in the dock
 * because it must stay reachable while an active job fills the bottom of the
 * screen — and because going offline must not be hidden behind a scroll.
 */
export function InspectorView({
  onCapturePhoto,
}: {
  onCapturePhoto: (slot: PhotoSlotDefinition) => void
}) {
  const { state } = useLive()
  const request = state.request
  const active = request && (request.status === 'en_route' || request.status === 'inspecting')

  return (
    <>
      <IdentityCard />

      {active && request ? (
        <ActiveJob request={request} onCapture={onCapturePhoto} />
      ) : request && isTerminal(request.status) ? (
        <FinishedJob request={request} />
      ) : (
        <IdleDock />
      )}
    </>
  )
}
