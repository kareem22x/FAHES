import Link from 'next/link'
import {
  ArrowLeft,
  CarFront,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Plus,
} from 'lucide-react'
import RequestCard, { canPayOnline } from '@/components/modules/customer/dashboard/request-card'
import { Price } from '@/components/ui/saudi-riyal'
import { requireRoles } from '@/lib/auth'
import { getCustomerRequests, summarizeRequests } from '@/lib/customer-data'
import { formatArabicDate, formatArabicNumber, statusOf } from '@/lib/inspection-status'
import type { InspectionOffer, StoredInspection } from '@/lib/inspection-store'

const flow = [
  // Same four steps, names and order as the home page.
  { title: 'انشر طلبك', text: 'حدد موقع السيارة ونوع الفحص والموعد المناسب.' },
  { title: 'اختر العرض', text: 'قارن عروض الفاحصين واقبل اللي يناسبك.' },
  { title: 'الفاحص يروح للسيارة', text: 'يفحصها في موقعها، وتتابع حالة الطلب من هنا.' },
  { title: 'استلم تقريرك', text: 'الصور والملاحظات ونتيجة كل بند توصل حسابك.' },
]

/** Top to bottom: what the customer has to act on first, then what is only worth following. */
const stepPriority = ['offers', 'pay', 'report', 'visit', 'assigned', 'waiting', 'past-report'] as const
type StepKind = (typeof stepPriority)[number]

const actionKinds: readonly StepKind[] = ['offers', 'pay', 'report']

/**
 * Nothing records whether a report was opened, so a finished one counts as a
 * to-do for a week after its appointment. Without the limit, last year's report
 * would hide an inspector who is on the way today.
 */
const FRESH_REPORT_MS = 7 * 24 * 60 * 60 * 1000

function acceptedOfferOf(request: StoredInspection): InspectionOffer | undefined {
  return request.offers.find((offer) => offer.id === request.acceptedOfferId)
}

function stepKindOf(request: StoredInspection, now: number): StepKind | null {
  if (request.status === 'cancelled') return null
  if (request.status === 'open') return request.offers.length > 0 ? 'offers' : 'waiting'
  // Only these two owe money: `initiated` is still with the gateway, and a
  // refunded or voided payment must not be asked for again from here.
  const owes = request.paymentStatus === 'unpaid' || request.paymentStatus === 'failed'
  if (canPayOnline && owes && acceptedOfferOf(request)) return 'pay'
  if (request.status === 'completed') {
    return now - new Date(request.scheduledAt).getTime() < FRESH_REPORT_MS ? 'report' : 'past-report'
  }
  return request.status === 'assigned' ? 'assigned' : 'visit'
}

function pickNextStep(requests: StoredInspection[], now = Date.now()) {
  const steps = requests.flatMap((request) => {
    const kind = stepKindOf(request, now)
    return kind ? [{ kind, request }] : []
  })
  // `requests` is newest first, so `find` settles a tie on the newest one.
  const next = stepPriority
    .map((kind) => steps.find((step) => step.kind === kind))
    .find((step) => step !== undefined) ?? null
  const others = steps.filter((step) => step !== next && actionKinds.includes(step.kind)).length
  return { next, others }
}

function offersTitle(count: number) {
  if (count === 1) return 'وصلك عرض واحد، راجعه'
  if (count === 2) return 'وصلك عرضين، اختر الأنسب'
  return `وصلتك ${formatArabicNumber(count)} ${count <= 10 ? 'عروض' : 'عرض'}، اختر الأنسب`
}

function othersLabel(count: number) {
  if (count === 1) return 'وفيه طلب ثاني يحتاج إجراء منك'
  if (count === 2) return 'وفيه طلبين غيره تحتاج إجراء منك'
  return `وفيه ${formatArabicNumber(count)} ${count <= 10 ? 'طلبات' : 'طلب'} غيره تحتاج إجراء منك`
}

function describeStep(kind: StepKind, request: StoredInspection): {
  title: string
  text: React.ReactNode
  action: string
  href: string
} {
  const id = encodeURIComponent(request.id)
  const requestHref = `/dashboard/requests#${request.id}`
  const status = statusOf(request.status)

  switch (kind) {
    case 'offers':
      return {
        title: offersTitle(request.offers.length),
        text: 'قارن الأسعار واقبل العرض المناسب. ما يبدأ الفحص قبل موافقتك.',
        action: request.offers.length === 1 ? 'راجع العرض' : 'قارن العروض',
        href: requestHref,
      }
    case 'pay': {
      const failed = request.paymentStatus === 'failed'
      return {
        title: failed ? 'ما اكتملت آخر محاولة دفع' : 'باقي عليك الدفع',
        text: <>المبلغ المستحق <Price amount={acceptedOfferOf(request)?.price ?? 0} /> حسب العرض اللي قبلته.</>,
        action: failed ? 'أعد المحاولة' : 'ادفع الآن',
        href: `/dashboard/requests/${id}/pay`,
      }
    }
    case 'report':
    case 'past-report':
      return {
        title: kind === 'report' ? 'تقرير سيارتك جاهز' : 'ما عليك شي الحين',
        text: kind === 'report' ? 'راجع نتيجة الفحص وملاحظات الفاحص.' : 'هذا آخر تقرير فحص في حسابك، وتقدر ترجع له.',
        action: 'افتح التقرير',
        href: `/dashboard/inspections/${id}`,
      }
    case 'visit':
    case 'assigned':
      return { title: status.label, text: status.hint, action: 'تابع الطلب', href: requestHref }
    case 'waiting':
      return {
        title: 'طلبك منشور، ننتظر العروض',
        text: `ما عليك شي الحين. أول عرض من الفاحصين في ${request.city} يظهر هنا.`,
        action: 'شوف الطلب',
        href: requestHref,
      }
  }
}

function NextStep({ requests }: { requests: StoredInspection[] }) {
  const { next, others } = pickNextStep(requests)

  if (!next) {
    return (
      <section className="app-next" aria-labelledby="next-step-title">
        <p className="app-next-label">الخطوة الجاية</p>
        <h2 id="next-step-title">{requests.length === 0 ? 'اطلب أول فحص لسيارتك' : 'ما عندك طلب قائم'}</h2>
        <p className="app-next-text">حدد السيارة وموقعها والموعد، وبعدها تقارن عروض الفاحصين.</p>
        <div className="app-next-actions">
          <Link href="/requests/new" className="btn app-next-main">اطلب فحص سيارتك <ArrowLeft size={18} /></Link>
        </div>
      </section>
    )
  }

  const { kind, request } = next
  const step = describeStep(kind, request)

  return (
    <section className="app-next" aria-labelledby="next-step-title">
      <p className="app-next-label">الخطوة الجاية</p>
      <h2 id="next-step-title">{step.title}</h2>
      <p className="app-next-text">{step.text}</p>
      <ul className="app-next-facts">
        <li><CarFront size={16} /> {request.vehicle.make} {request.vehicle.model} · {request.vehicle.year}</li>
        {request.status !== 'completed' && (
          <li><Clock3 size={16} /> {request.status === 'open' ? 'الموعد المطلوب' : 'الموعد'}: {formatArabicDate(request.scheduledAt)}</li>
        )}
      </ul>
      <div className="app-next-actions">
        <Link href={step.href} className="btn app-next-main">{step.action} <ArrowLeft size={18} /></Link>
        <Link href="/requests/new" className="app-next-new"><Plus size={16} /> طلب فحص جديد</Link>
      </div>
      {others > 0 && (
        <Link href="/dashboard/requests" className="app-next-more">{othersLabel(others)} <ArrowLeft size={15} /></Link>
      )}
    </section>
  )
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>
}) {
  const session = await requireRoles(['customer'])
  const [query, requests] = await Promise.all([
    searchParams,
    getCustomerRequests(session.sub),
  ])
  const summary = summarizeRequests(requests)
  const latest = requests.slice(0, 3)
  const tally = [
    { label: 'نشطة', value: summary.active },
    { label: 'عروض', value: summary.pendingOffers },
    { label: 'مكتملة', value: summary.completed },
    { label: 'كل الطلبات', value: summary.total },
  ]
  // Set by the booking wizard. Tied to a real open request so a bookmarked URL
  // does not keep announcing something that happened last month.
  const justPublished = query.request === 'created' && requests.some((request) => request.status === 'open')

  return (
    <div className="app-page cu-page">
      {justPublished && (
        <section className="app-published" role="status">
          <span><CheckCircle2 size={22} /></span>
          <div>
            <strong>طلبك انتشر للفاحصين. وش يصير الحين؟</strong>
            <ol>
              <li>الفاحصون في مدينة السيارة يرسلون عروضهم بأسعارهم.</li>
              <li>ارجع لهذي الصفحة، قارن العروض واقبل الأنسب. ما يبدأ الفحص قبل موافقتك.</li>
              <li>تابع حالة الفاحص من طلبك، ويوصلك التقرير هنا بعد الفحص.</li>
            </ol>
          </div>
        </section>
      )}

      <NextStep requests={requests} />

      <div className="app-columns">
        <section className="app-panel cu-orders">
          <header className="app-panel-head">
            <div>
              <h2>أحدث طلباتي</h2>
              {requests.length > latest.length && <p>آخر 3 طلبات، والباقي في «كل الطلبات».</p>}
            </div>
            {latest.length > 0 && <Link href="/dashboard/requests" className="cu-link">كل الطلبات <ArrowLeft size={15} /></Link>}
          </header>

          {latest.length === 0 ? (
            <div className="app-empty">
              <strong>ما عندك طلبات فحص حتى الآن</strong>
              <p>بعد ما تنشر طلبك تلقى حالته وعروض الفاحصين هنا.</p>
            </div>
          ) : (
            <div className="cu-request-list">
              {latest.map((request) => <RequestCard key={request.id} request={request} compact />)}
            </div>
          )}
        </section>

        <aside className="app-aside">
          {/* Four zeros tell a new customer nothing. */}
          {summary.total > 0 && (
            <dl className="app-tally" aria-label="ملخص طلباتك">
              {tally.map(({ label, value }) => (
                <div key={label}><dt>{label}</dt><dd>{formatArabicNumber(value)}</dd></div>
              ))}
            </dl>
          )}

          <section className="app-panel cu-help">
            {/* Open for a first visit; someone who already has a request knows the way. */}
            <details open={requests.length === 0}>
              <summary><h2>كيف يعمل الفحص؟</h2><ChevronDown size={20} aria-hidden="true" /></summary>
              <ol className="cu-scale-steps">
                {flow.map(({ title, text }) => (
                  <li key={title}><strong>{title}</strong><p>{text}</p></li>
                ))}
              </ol>
            </details>
            <details>
              <summary><h2>حسابك محمي</h2><ChevronDown size={20} aria-hidden="true" /></summary>
              <p>تسجيل الدخول والجلسات تُدار عبر Clerk، وقرارات الصلاحية وملكية الطلبات تُتحقق على الخادم قبل أي عرض أو قبول.</p>
            </details>
            <Link href="/dashboard/profile" className="cu-help-link">إدارة ملفي الشخصي <ArrowLeft size={15} /></Link>
          </section>
        </aside>
      </div>
    </div>
  )
}
