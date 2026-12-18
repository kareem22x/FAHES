import Link from 'next/link'
import { AlertTriangle, Check } from 'lucide-react'
import { CustomerOfferActions } from '@/components/modules/customer/offer-actions'
import { Price } from '@/components/ui/saudi-riyal'
import { formatArabicDate, formatArabicNumber, inspectionFlow, statusOf } from '@/lib/inspection-status'
import { paymentKeyMode, paymentMethodLabel } from '@/lib/payments/payment-outcomes'
import type { StoredInspection } from '@/lib/inspection-store'

export const canPayOnline = paymentKeyMode(process.env.NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY) !== 'unconfigured'

function Flow({ step }: { step: number }) {
  const isLast = step === inspectionFlow.length - 1
  return (
    <div className="cu-scale">
      <div className="cu-scale-line" aria-hidden="true">
        {inspectionFlow.map((item, index) => (
          <span
            key={item.status}
            className={index < step || isLast ? 'is-done' : index === step ? 'is-current' : undefined}
          />
        ))}
      </div>
      <small>المرحلة {step + 1} من {inspectionFlow.length}</small>
    </div>
  )
}

export default function RequestCard({
  request,
  showOffers = true,
  compact = false,
}: {
  request: StoredInspection
  showOffers?: boolean
  compact?: boolean
}) {
  const meta = statusOf(request.status)
  // The shared label for `open` is «بانتظار العروض», which is wrong once one arrived.
  const hasOffers = request.status === 'open' && request.offers.length > 0
  const stateLabel = hasOffers ? 'بانتظار اختيارك' : meta.label
  const stateHint = hasOffers
    ? 'وصلتك عروض. اقبل العرض المناسب لك.'
    : request.status === 'open'
      ? `طلبك منشور على الفاحصين في ${request.city}. يظهر أول عرض هنا بمجرد وصوله.`
      : meta.hint
  const isAssigned = request.status !== 'open' && request.status !== 'cancelled'
  const acceptedOffer = request.offers.find((offer) => offer.id === request.acceptedOfferId)
  const visibleOffers = isAssigned
    ? request.offers.filter((offer) => offer.status === 'accepted' || offer.status === 'declined')
    // Cheapest first while the customer is still choosing. `slice` because the
    // stored array is shared through the per-request cache.
    : request.offers.slice().sort((a, b) => a.price - b.price)

  const failed = request.paymentStatus === 'failed'

  return (
    <article id={request.id} className={`cu-request scroll-mt-24 ${compact ? 'is-compact' : ''}`}>
      <header className="cu-request-top">
        <h3>{request.vehicle.make} {request.vehicle.model} <span>{request.vehicle.year}</span></h3>
        <p>{request.city}، {request.district} · <bdi dir="ltr">{request.id}</bdi></p>
      </header>

      <div className={`cu-state is-${meta.tone}`}>
        <strong>{stateLabel}</strong>
        <p>{stateHint}</p>
        {request.status !== 'cancelled' && <Flow step={meta.step} />}
      </div>

      <dl className="cu-facts">
        <div><dt>{request.status === 'open' ? 'الموعد المطلوب' : 'موعد الفحص'}</dt><dd>{formatArabicDate(request.scheduledAt)}</dd></div>
        <div><dt>نوع الفحص</dt><dd>{request.services.join('، ') || 'فحص شامل'}</dd></div>
        <div><dt>العداد</dt><dd>{request.vehicle.mileage ? `${formatArabicNumber(request.vehicle.mileage)} كم` : 'غير مذكور'}</dd></div>
      </dl>

      {/*
        الدفع يظهر فقط بعد قبول عرض، لأن المبلغ المتّفق عليه هو ما يستطيع الخادم
        التحقّق منه. الطلب المدفوع يعرض إيصالًا مختصرًا بدل الزر — وإخفاء الزر
        مقصود: تكرار الدفع ليس إجراءً يجب أن يكون على بُعد نقرة واحدة.
      */}
      {isAssigned && acceptedOffer && (
        <div className="cu-deal">
          <div>
            <p>الفاحص <strong>{acceptedOffer.inspectorName}</strong>{(failed || request.paymentStatus === 'paid') && <>، بمبلغ <Price amount={acceptedOffer.price} /></>}</p>
            {request.paymentStatus === 'paid' ? (
              <p className="cu-deal-state is-paid">
                <Check size={16} /> مدفوع <Price amount={request.paymentAmount ?? acceptedOffer.price} />
                {request.paymentMethod ? ` · ${paymentMethodLabel(request.paymentMethod)}` : ''}
              </p>
            ) : (
              <p className={`cu-deal-state ${failed ? 'is-failed' : ''}`}>
                {failed
                  ? <><AlertTriangle size={16} /> لم تكتمل آخر محاولة دفع</>
                  : <>المبلغ المستحق <Price amount={acceptedOffer.price} /></>}
              </p>
            )}
          </div>
          {/* Without a gateway key the pay page can only show an error, so the
              button is not offered at all. */}
          {request.paymentStatus !== 'paid' && (canPayOnline ? (
            <Link href={`/dashboard/requests/${encodeURIComponent(request.id)}/pay`} className="btn btn-primary btn-sm">
              {failed ? 'أعد المحاولة' : 'ادفع الآن'}
            </Link>
          ) : (
            <span className="cu-deal-off">الدفع الإلكتروني غير مفعّل حاليًا</span>
          ))}
        </div>
      )}

      {/* Once an inspector is chosen, the compact card already names them and the price above. */}
      {showOffers && visibleOffers.length > 0 && !(compact && acceptedOffer) && (
        <section className="cu-offers">
          <h4>{isAssigned ? 'العروض' : 'عروض الفاحصين'} ({visibleOffers.length})</h4>
          <div className="cu-offer-list">
            {visibleOffers.map((offer, index) => (
              <div key={offer.id} className="cu-offer">
                <div className="cu-offer-who">
                  <strong>{offer.inspectorName}</strong>
                  {!isAssigned && index === 0 && visibleOffers.length > 1 && offer.price < visibleOffers[1].price && <em>الأقل سعرًا</em>}
                  {offer.status === 'accepted' && <em>تم الاختيار</em>}
                  {offer.status === 'declined' && <em>لم يتم الاختيار</em>}
                </div>
                <span className="cu-offer-price"><Price amount={offer.price} /></span>
                {/* The stand-in note says nothing about this offer, so the short card skips it. */}
                {(offer.note || !compact) && <p className="cu-offer-note">{offer.note || 'قدّم الفاحص سعره لفحص السيارة في موقعها.'}</p>}
                <small className="cu-offer-time">وصل {formatArabicDate(offer.createdAt)}</small>
                {!isAssigned && <CustomerOfferActions inspectionId={request.id} offerId={offer.id} inspectorName={offer.inspectorName} price={offer.price} />}
              </div>
            ))}
          </div>
        </section>
      )}

      <footer className="cu-request-foot">
        {request.status === 'completed' && (
          <Link href={`/dashboard/inspections/${encodeURIComponent(request.id)}`} className="btn btn-primary btn-sm">عرض تقرير الفحص</Link>
        )}
        {compact && <Link href={`/dashboard/requests#${request.id}`} className="cu-link">تفاصيل الطلب</Link>}
        {request.status !== 'completed' && request.status !== 'cancelled' && (
          <Link href={`/support/tickets?request=${encodeURIComponent(request.id)}`} className="cu-link">تعديل أو إلغاء؟ راسل الدعم</Link>
        )}
        <span>نُشر في {formatArabicDate(request.createdAt, { dateStyle: 'medium' })}</span>
      </footer>
    </article>
  )
}
