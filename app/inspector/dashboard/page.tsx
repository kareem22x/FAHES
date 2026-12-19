import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  CalendarDays,
  CarFront,
  Check,
  CircleHelp,
  ClipboardCheck,
  Clock3,
  FileSignature,
  FileText,
  MapPin,
  Navigation,
  ShieldCheck,
  WalletCards,
} from 'lucide-react'
import { InspectorShell } from '@/components/modules/inspector/inspector-shell'
import { InspectorOfferForm } from '@/components/modules/inspector/offer-form'
import { InspectorProfileSettings } from '@/components/modules/inspector/profile-settings'
import { Price } from '@/components/ui/saudi-riyal'
import { SUPPORTED_CITIES } from '@/lib/locations/saudi-cities'
import { requireRoles } from '@/lib/auth'
import { countUnreadNotifications, listNotifications } from '@/lib/notifications/store'
import {
  listAssignedInspectionsForInspector,
  listCompletedInspectionsForInspector,
  listOpenInspectionsForInspector,
} from '@/lib/inspection-store'
import { formatArabicDate, formatArabicNumber, statusOf } from '@/lib/inspection-status'
import { getUserById } from '@/lib/user-store'
import { getLatestContractForInspector } from '@/lib/admin/recruitment'
import { contractStatusLabels, feeSummary } from '@/lib/admin/recruitment-rules'
import { splitBookingNotes } from '@/types/booking'
// Relative until this file is committed: the build refuses `@/` imports git does not track.
import FilterList from '../../../components/ui/filter-list'

/** The server may run in another time zone; a visit's day is always the day in Riyadh. */
const riyadhDay = (value: string | number | Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(value))

function visitDay(scheduledAt: string, now: number): 'late' | 'today' | 'tomorrow' | 'later' {
  const day = riyadhDay(scheduledAt)
  const today = riyadhDay(now)
  if (day < today) return 'late'
  if (day === today) return 'today'
  return day === riyadhDay(now + 24 * 60 * 60_000) ? 'tomorrow' : 'later'
}

const visitGroups = [
  { key: 'late', title: 'فات موعدها' },
  { key: 'today', title: 'اليوم' },
  { key: 'tomorrow', title: 'بكرة' },
  { key: 'later', title: 'بعدها' },
] as const

const mapsUrl = (visit: { city: string; district: string; address: string }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${visit.city} ${visit.district} ${visit.address}`)}`

export default async function InspectorDashboardPage() {
  const session = await requireRoles(['inspector'])
  const user = await getUserById(session.sub)
  const inspectorProfile = user?.inspectorProfile
  const selectedCities = inspectorProfile?.cities ?? []
  const isOnline = inspectorProfile?.isOnline ?? false
  const [requests, assigned, completed] = await Promise.all([
    listOpenInspectionsForInspector(session.sub, selectedCities),
    listAssignedInspectionsForInspector(session.sub),
    listCompletedInspectionsForInspector(session.sub),
  ])
  const [notifications, unreadNotifications, contract] = await Promise.all([
    listNotifications(session.sub),
    countUnreadNotifications(session.sub),
    getLatestContractForInspector(session.sub).catch(() => null),
  ])
  const now = new Date().getTime()
  const newRequests = requests.filter((request) => !request.myOffer)
  const todayAppointments = assigned.filter((inspection) => visitDay(inspection.scheduledAt, now) === 'today')
  // Figures come from accepted offers only. A visit without one adds nothing.
  const paidWork = completed.flatMap((inspection) => inspection.myOffer ? [{ day: riyadhDay(inspection.scheduledAt), price: inspection.myOffer.price }] : [])
  const sumPrices = (rows: typeof paidWork) => rows.reduce((total, row) => total + row.price, 0)
  const thisMonth = paidWork.filter((row) => row.day.slice(0, 7) === riyadhDay(now).slice(0, 7))
  const waitingOffers = requests.filter((request) => request.myOffer)
  // Offer performance: accepted offers are those already assigned or completed
  // (an offer only becomes assigned after the customer accepts it).
  const acceptedOffers = assigned.length + completed.length
  const submittedOffers = waitingOffers.length + acceptedOffers
  const acceptanceRate = submittedOffers > 0 ? Math.round((acceptedOffers / submittedOffers) * 100) : 0
  const averageAcceptedPrice = paidWork.length > 0 ? Math.round(sumPrices(paidWork) / paidWork.length) : 0
  // Shared formatters so prices and dates read identically across the product.
  const currency = { format: (value: number) => formatArabicNumber(value) }
  const dateFormat = { format: (value: Date | number | string) => formatArabicDate(value instanceof Date ? value.getTime() : value) }

  return (
    <InspectorShell
      active="home"
      breadcrumb="مساحة العمل"
      description="متابعة طلبات الفحص والمواعيد في مدن التغطية."
      name={user?.name || 'موظف الفحص'}
      phone={session.phone}
      phoneVerified={session.phoneVerified}
      isOnline={isOnline}
      notifications={notifications}
      unread={unreadNotifications}
      pendingRequests={newRequests.length}
      ownerSurface={session.surface === 'inspector'}
    >
            <section id="overview" className="inspector-welcome">
              <div>
                <span className="inspector-section-kicker"><span className="inspector-kicker-dot" /> لوحة اليوم</span>
                <h1>مرحبًا، {user?.name || 'موظف الفحص'} <span aria-hidden="true">👋</span></h1>
                <p>إليك ملخص طلبات ومواعيد الفحص الخاصة بك.</p>
              </div>
              <span className="inspector-approved-badge"><BadgeCheck size={17} /> موظف معتمد</span>
            </section>

            <section className="inspector-stats-grid" aria-label="ملخص أعمال الفحص">
              <a href="#requests" className="inspector-stat-card">
                <span className="inspector-stat-icon"><ClipboardCheck size={19} /></span>
                <span className="inspector-stat-label">طلبات جديدة</span>
                <strong>{newRequests.length}</strong>
                <small>في المدن التي تغطيها</small>
              </a>
              <a href="#schedule" className="inspector-stat-card">
                <span className="inspector-stat-icon"><CalendarDays size={19} /></span>
                <span className="inspector-stat-label">مواعيد اليوم</span>
                <strong>{todayAppointments.length}</strong>
                <small>طلبات مسندة اليوم</small>
              </a>
              <a href="#assigned" className="inspector-stat-card">
                <span className="inspector-stat-icon"><CarFront size={19} /></span>
                <span className="inspector-stat-label">فحوصات مسندة</span>
                <strong>{assigned.length}</strong>
                <small>بانتظار تنفيذ الفحص</small>
              </a>
              <a href="#reports" className="inspector-stat-card">
                <span className="inspector-stat-icon"><FileText size={19} /></span>
                <span className="inspector-stat-label">تقارير مكتملة</span>
                <strong>{completed.length}</strong>
                <small>تقارير أرسلت للعملاء</small>
              </a>
            </section>

            <div className="inspector-notice">
              <span><ShieldCheck size={18} /></span>
              <p><strong>خصوصية العميل أولًا.</strong> لا يظهر رقم جوال العميل في لوحة الطلبات. يظهر عنوان السيارة للفاحصين المعتمدين في مدينة الطلب فقط.</p>
            </div>

            <section id="schedule" className="inspector-panel inspector-schedule-section">
              <div className="inspector-section-heading">
                <div><span className="inspector-section-kicker"><CalendarDays size={14} /> جدول اليوم</span><h2>المواعيد القادمة</h2></div>
                <span className="inspector-section-count">{assigned.length} موعد</span>
              </div>
              {assigned.length === 0 ? (
                <div className="inspector-empty-state">
                  <span><CalendarDays size={23} /></span>
                  <h3>لا توجد مواعيد مسندة حتى الآن</h3>
                  <p>بعد قبول العميل لأحد عروضك، سيظهر موعد الفحص هنا.</p>
                </div>
              ) : (
                visitGroups.map((group) => {
                  const visits = assigned.filter((inspection) => visitDay(inspection.scheduledAt, now) === group.key)
                  if (visits.length === 0) return null
                  return (
                    <div key={group.key} className="inspector-visit-group">
                      <h3 className={group.key === 'late' ? 'is-late' : undefined}>{group.title} <span>{visits.length}</span></h3>
                      <div className="inspector-schedule-list">
                        {visits.map((inspection) => (
                          <article key={inspection.id} className="inspector-schedule-item">
                            <div className="inspector-schedule-time">
                              <strong>{formatArabicDate(inspection.scheduledAt, { hour: 'numeric', minute: '2-digit' })}</strong>
                              <small>{formatArabicDate(inspection.scheduledAt, { weekday: 'short', day: 'numeric', month: 'short' })}</small>
                            </div>
                            <span className="inspector-schedule-marker" />
                            <div className="inspector-schedule-content">
                              <div><strong>{inspection.vehicle.make} {inspection.vehicle.model} {inspection.vehicle.year}</strong><span className="inspector-request-status">{statusOf(inspection.status).label}</span></div>
                              <p><MapPin size={14} />{inspection.city}، {inspection.district}<span>·</span>{inspection.services.join('، ')}</p>
                            </div>
                            <div className="inspector-visit-links">
                              <a href={mapsUrl(inspection)} target="_blank" rel="noreferrer" className="inspector-inline-link">الخريطة <Navigation size={15} /></a>
                              <Link href={`/inspector/dashboard/inspections/${encodeURIComponent(inspection.id)}`} className="inspector-inline-link">افتح الفحص <ArrowUpRight size={15} /></Link>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )
                })
              )}
            </section>

            <div id="work-area" className="inspector-main-grid">
              <InspectorProfileSettings
                cities={selectedCities}
                isOnline={isOnline}
                availableCities={SUPPORTED_CITIES}
              />

              <aside id="verification" className="inspector-side-card">
                <span className="inspector-side-card-icon"><BadgeCheck size={20} /></span>
                <h2>جاهز لاستقبال الطلبات؟</h2>
                <p>حدد المدن التي تغطيها وفعّل حالة التوفر عند استعدادك لتقديم عروض جديدة.</p>
                <div className="inspector-check-row"><BadgeCheck size={16} /><span>الاعتماد</span><strong>مكتمل</strong></div>
                <div className="inspector-check-row"><MapPin size={16} /><span>مدن التغطية</span><strong>{selectedCities.length ? `${selectedCities.length} مدن` : 'غير محددة'}</strong></div>
                <div className="inspector-check-row"><ClipboardCheck size={16} /><span>طلبات بانتظار عرضك</span><strong>{newRequests.length}</strong></div>
                <a href="#requests" className="inspector-details-link">استعراض الطلبات <ArrowLeft size={15} /></a>
              </aside>
            </div>

            {contract && (
              <section id="contract" className="inspector-panel inspector-contract-panel">
                <div className="inspector-section-heading">
                  <div>
                    <span className="inspector-section-kicker"><FileSignature size={14} /> التوظيف</span>
                    <h2>عقدي مع المنصة</h2>
                  </div>
                  <span className="inspector-section-count">{contractStatusLabels[contract.status]}</span>
                </div>
                <div className="inspector-contract-summary">
                  <div><small>رقم العقد</small><strong dir="ltr">{contract.contractNumber}</strong></div>
                  <div><small>الأتعاب</small><strong>{feeSummary(contract.feeModel, contract.feeAmount, contract.feePercent)}</strong></div>
                  <div><small>المدة</small><strong>{contract.endDate ? `حتى ${contract.endDate}` : 'غير محددة المدة'}</strong></div>
                  <Link href="/inspector/contract" className="inspector-details-link">عرض العقد كاملًا <ArrowLeft size={15} /></Link>
                </div>
              </section>
            )}

            <section id="requests" className="inspector-requests-section">
              <div className="inspector-requests-heading">
                <div><span className="inspector-section-kicker"><ClipboardCheck size={14} /> فرص الفحص</span><h2>طلبات فحص جديدة</h2></div>
                <span className="inspector-section-count">{requests.length} طلب</span>
              </div>
              {requests.length === 0 ? (
                <div className="inspector-empty-state">
                  <span><CarFront size={24} /></span>
                  <h3>{isOnline ? 'لا توجد طلبات فحص جديدة' : 'فعّل حالة التوفر لتقديم عروض'}</h3>
                  <p>{selectedCities.length ? 'ستظهر هنا الطلبات المنشورة في المدن التي اخترتها.' : 'اختر مدن العمل واحفظها لتظهر الطلبات المناسبة لك.'}</p>
                </div>
              ) : (
                <FilterList
                  className="inspector-request-list"
                  searchLabel="ابحث بالسيارة أو الحي أو رقم الطلب"
                  tabs={[
                    { key: 'new', label: 'ما قدمت عليها' },
                    { key: 'offered', label: 'قدمت عرضك' },
                    { key: 'soon', label: 'موعدها اليوم أو بكرة' },
                  ]}
                  items={requests.map((request) => {
                    const { listingUrl, text } = splitBookingNotes(request.notes)
                    const day = visitDay(request.scheduledAt, now)
                    return {
                      id: request.id,
                      text: [request.id, request.vehicle.make, request.vehicle.model, request.vehicle.year, request.city, request.district, ...request.services].join(' '),
                      tags: [request.myOffer ? 'offered' : 'new', ...(day === 'today' || day === 'tomorrow' ? ['soon'] : [])],
                      node: (
                    <article className="inspector-request-card">
                      <div className="inspector-request-card-top">
                        <div className="inspector-request-vehicle">
                          <span className="inspector-request-car-icon"><CarFront size={20} /></span>
                          <div>
                            <span className="inspector-request-number">{request.id}</span>
                            <h3>{request.vehicle.make} {request.vehicle.model} <span>{request.vehicle.year}</span></h3>
                          </div>
                        </div>
                        <span className="inspector-request-status">{request.myOffer ? 'تم تقديم عرضك' : 'بانتظار الفاحص'}</span>
                      </div>
                      <div className="inspector-request-details">
                        <div><MapPin size={15} /><span><small>موقع السيارة</small><strong>{request.city}، {request.district}</strong><span className="inspector-request-address">{request.address}</span></span></div>
                        <div><Navigation size={15} /><span><small>نوع الفحص</small><strong>{request.services.join('، ')}</strong></span></div>
                        <div><Clock3 size={15} /><span><small>الموعد المطلوب</small><strong>{dateFormat.format(new Date(request.scheduledAt))}</strong></span></div>
                        <div><CarFront size={15} /><span><small>الممشى</small><strong>{request.vehicle.mileage !== null ? `${currency.format(request.vehicle.mileage)} كم` : 'غير مذكور'}</strong></span></div>
                      </div>
                      {/* Plain text on purpose: the customer typed this address and nobody has checked it. */}
                      <p className="inspector-request-note"><strong>رابط الإعلان:</strong> {listingUrl ? <bdi dir="ltr">{listingUrl}</bdi> : 'غير مذكور'}</p>
                      <p className="inspector-request-note"><strong>ملاحظات العميل:</strong> {text || 'غير مذكور'}</p>
                      <div className="inspector-request-actions">
                        <Link href={`/inspector/dashboard/inspections/${encodeURIComponent(request.id)}`} className="inspector-details-link">عرض الطلب <ArrowLeft size={15} /></Link>
                        {request.myOffer ? (
                          <div className="inspector-offer-submitted"><Check size={15} /> عرضك <strong><Price amount={request.myOffer.price} /></strong> بانتظار رد العميل</div>
                        ) : isOnline ? (
                          <InspectorOfferForm inspectionId={request.id} />
                        ) : (
                          <p className="inspector-offline-hint">فعّل حالة التوفر لتقديم عرض.</p>
                        )}
                      </div>
                    </article>
                      ),
                    }
                  })}
                />
              )}
            </section>

            <section id="assigned" className="inspector-requests-section inspector-followup-section">
              <div className="inspector-requests-heading">
                <div><span className="inspector-section-kicker"><CarFront size={14} /> بعد اختيار العرض</span><h2>الفحوصات المسندة</h2></div>
                <span className="inspector-section-count">{assigned.length} فحص</span>
              </div>
              {assigned.length === 0 ? (
                <div className="inspector-empty-state">
                  <span><ClipboardCheck size={23} /></span>
                  <h3>لا توجد فحوصات مسندة</h3>
                  <p>عند قبول العميل لعرضك، سيظهر الطلب هنا ويمكنك فتح خطوات الفحص.</p>
                </div>
              ) : (
                <div className="inspector-assigned-list">
                  {assigned.map((inspection) => (
                    <article key={inspection.id} className="inspector-assigned-card">
                      <div className="inspector-assigned-main">
                        <span className="inspector-request-car-icon"><CarFront size={20} /></span>
                        <div><span className="inspector-request-number">{inspection.id}</span><h3>{inspection.vehicle.make} {inspection.vehicle.model} · {inspection.vehicle.year}</h3><p><MapPin size={14} />{inspection.city}، {inspection.district}</p></div>
                      </div>
                      <div className="inspector-assigned-info"><small>موعد الفحص</small><strong>{dateFormat.format(new Date(inspection.scheduledAt))}</strong></div>
                      <div className="inspector-assigned-info"><small>عرضك المقبول</small><strong>{inspection.myOffer ? <Price amount={inspection.myOffer.price} /> : '—'}</strong></div>
                      <Link href={`/inspector/dashboard/inspections/${encodeURIComponent(inspection.id)}`} className="inspector-primary-link">افتح سير الفحص <ArrowLeft size={15} /></Link>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section id="reports" className="inspector-requests-section">
              <div className="inspector-requests-heading"><div><span className="inspector-section-kicker"><FileText size={14} /> التقارير الصادرة</span><h2>تقارير الفحص</h2></div><span className="inspector-section-count">{completed.length} تقرير</span></div>
              {completed.length === 0 ? <div className="inspector-empty-state"><span><FileText size={22} /></span><h3>لا توجد تقارير مكتملة</h3><p>تظهر تقاريرك هنا بعد إنهاء الفحص وإرساله للعميل.</p></div> : <div className="inspector-assigned-list">
                {completed.map((inspection) => <article key={inspection.id} className="inspector-assigned-card">
                  <div className="inspector-assigned-main"><span className="inspector-request-car-icon"><FileText size={19} /></span><div><span className="inspector-request-number">{inspection.id}</span><h3>{inspection.vehicle.make} {inspection.vehicle.model} · {inspection.vehicle.year}</h3><p><MapPin size={14} />{inspection.city}، {inspection.district}</p></div></div>
                  <div className="inspector-assigned-info"><small>الخدمات</small><strong>{inspection.services.join('، ')}</strong></div>
                  <Link href={`/inspector/dashboard/inspections/${encodeURIComponent(inspection.id)}`} className="inspector-primary-link">عرض التقرير <ArrowLeft size={14} /></Link>
                </article>)}
              </div>}
            </section>

            <section id="earnings" className="inspector-panel inspector-money" aria-labelledby="earnings-title">
              <div className="inspector-section-heading">
                <div><span className="inspector-section-kicker"><WalletCards size={14} /> حسب عروضك المقبولة</span><h2 id="earnings-title">قيمة فحوصاتك</h2></div>
              </div>
              {paidWork.length === 0 ? (
                <p className="inspector-money-note">تطلع الأرقام هنا بعد أول فحص تكمله.</p>
              ) : (
                <dl>
                  <div><dt>هذا الشهر</dt><dd><Price amount={sumPrices(thisMonth)} /></dd><dd>{formatArabicNumber(thisMonth.length)} فحص</dd></div>
                  <div><dt>كل الفحوصات المكتملة</dt><dd><Price amount={sumPrices(paidWork)} /></dd><dd>{formatArabicNumber(paidWork.length)} فحص</dd></div>
                  <div><dt>متوسط الفحص</dt><dd><Price amount={Math.round(sumPrices(paidWork) / paidWork.length)} /></dd><dd>من السعر المتفق عليه</dd></div>
                  <div><dt>عروض تنتظر الرد</dt><dd>{formatArabicNumber(waitingOffers.length)}</dd><dd><a href="#requests">شوفها</a></dd></div>
                </dl>
              )}
              <p className="inspector-money-note">هذي أسعار عروضك المقبولة، مو رصيد محوّل لك.</p>
            </section>

            <section id="performance" className="inspector-panel inspector-performance" aria-labelledby="performance-title">
              <div className="inspector-section-heading">
                <div><span className="inspector-section-kicker"><BadgeCheck size={14} /> مؤشرات الأداء</span><h2 id="performance-title">أداء العروض</h2></div>
              </div>
              <div className="inspector-performance-grid">
                <div>
                  <small>عروض مقدَّمة</small>
                  <strong>{formatArabicNumber(submittedOffers)}</strong>
                  <span>خلال الفترة الحالية</span>
                </div>
                <div>
                  <small>عروض مقبولة</small>
                  <strong>{formatArabicNumber(acceptedOffers)}</strong>
                  <span>اختارها العملاء</span>
                </div>
                <div>
                  <small>نسبة القبول</small>
                  <strong>{formatArabicNumber(acceptanceRate)}%</strong>
                  <span>من إجمالي عروضك</span>
                </div>
                <div>
                  <small>متوسط قيمة الفحص</small>
                  <strong>{averageAcceptedPrice > 0 ? <Price amount={averageAcceptedPrice} /> : '—'}</strong>
                  <span>من العروض المقبولة</span>
                </div>
              </div>
            </section>

            <section id="notifications" className="inspector-panel inspector-money" aria-labelledby="notifications-title">
              <div className="inspector-section-heading">
                <div><span className="inspector-section-kicker"><Bell size={14} /> آخر التحديثات</span><h2 id="notifications-title">الإشعارات</h2></div>
                {unreadNotifications > 0 && <span className="inspector-section-count">{formatArabicNumber(unreadNotifications)} جديد</span>}
              </div>
              {notifications.length === 0 ? (
                <p className="inspector-money-note">ما وصلك إشعار للحين.</p>
              ) : (
                <ul className="inspector-notice-list">
                  {notifications.slice(0, 5).map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      {item.body && <p>{item.body}</p>}
                      <small>{formatArabicDate(item.createdAt)}</small>
                      {item.href?.startsWith('/') && !item.href.startsWith('//') && <Link href={item.href} className="inspector-inline-link">افتح</Link>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section id="support" className="inspector-empty-panel">
              <span className="inspector-side-card-icon"><CircleHelp size={19} /></span>
              <div><h2>الدعم الفني</h2><p>عندك مشكلة في طلب أو في الموقع؟ افتح تذكرة واربطها بالفحص.</p></div>
              <Link href="/support/tickets" className="inspector-details-link">افتح تذكرة <ArrowLeft size={15} /></Link>
            </section>

            <footer className="inspector-footer">فاحص · لوحة موظف الفحص <span>بيانات العملاء وعناوين المركبات محمية.</span></footer>
    </InspectorShell>
  )
}
