import Link from 'next/link'
import {
  ArrowLeft,
  CarFront,
  Clock3,
  Download,
  FileText,
  Flag,
  Gavel,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from 'lucide-react'
import { requireAdminPage } from '@/lib/admin/rbac'
import { adminOverview, listAuditEvents, listInspectionAnnotations, listAllInspections } from '@/lib/admin/store'
import { auditEventLabel, auditEventTone } from '@/lib/admin/labels'
import { formatArabicDate, formatArabicNumber, statusOf } from '@/lib/inspection-status'
import { listInspectorApplications, listUsers } from '@/lib/user-store'
import { LiveRefresh } from '@/components/admin/live-refresh'
import { OrdersTable, type OrderRow } from '@/components/admin/orders-table'
import { Sparkline } from '@/components/admin/sparkline'
import { listTicketsForAdmin } from '@/lib/support/store'
import {
  dailyCounts,
  inspectionAmount,
  monthProgress,
  serviceSummary,
  topCities,
  topInspectors,
} from '@/lib/admin/overview-insights'
// Relative until these are committed: the build refuses `@/` imports git does not track.
import FilterList from '../../../../components/ui/filter-list'
import { lateLabel, listAttention } from './attention'

export const dynamic = 'force-dynamic'

/** Inspection status tone → the `admin-badge-*` colour families. */
const statusBadge = {
  done: 'good',
  cancelled: 'bad',
  progress: 'neutral',
  open: 'warn',
} as const

export default async function AdminOverviewPage() {
  // Every console page guards itself: a layout is not re-run on every render of the
  // page below it, so the layout's check alone is not a boundary.
  await requireAdminPage()

  const [stats, recentAudit, inspections, annotations, users, tickets, applications] = await Promise.all([
    adminOverview(),
    listAuditEvents({ limit: 8 }),
    listAllInspections(),
    listInspectionAnnotations(),
    listUsers(),
    listTicketsForAdmin(),
    listInspectorApplications().catch(() => []),
  ])

  // Recruitment is public now: most applications have no account and therefore
  // never appear in `stats.pendingInspectors` (which counts user_profiles).
  // Counting the application rows is what the operator actually has to review.
  const pendingApplications = applications.filter((application) =>
    application.status ? application.status === 'pending' : true,
  ).length

  const now = new Date().getTime()
  const nameById = new Map(users.map((user) => [user.id, user.name]))
  const flagged = [...annotations.values()].filter((annotation) => annotation.decision === 'flagged')

  const stuck = listAttention(inspections, tickets, now)

  // ── Charts and standings: pure helpers in `lib/admin/overview-insights.ts` ──
  const week = dailyCounts(inspections, now, 7)
  const weekTotal = week.reduce((sum, point) => sum + point.count, 0)
  const weekPeak = Math.max(1, ...week.map((point) => point.count))
  const newUsersWeek = dailyCounts(users, now, 7).map((point) => point.count)
  const standings = topInspectors(inspections, nameById, 4)
  const cities = topCities(inspections, 5)
  const month = monthProgress(inspections, now)

  const orders: OrderRow[] = inspections.slice(0, 8).map((inspection) => {
    const meta = statusOf(inspection.status)
    const annotation = annotations.get(inspection.id)
    return {
      id: inspection.id,
      code: `#${inspection.id.slice(-6).toUpperCase()}`,
      href: `/admin/inspections?q=${encodeURIComponent(inspection.id)}`,
      customer: nameById.get(inspection.customerId) ?? '—',
      vehicle: `${inspection.vehicle.make} ${inspection.vehicle.model} ${inspection.vehicle.year}`,
      service: serviceSummary(inspection.services),
      city: inspection.city,
      statusLabel: meta.label,
      tone: statusBadge[meta.tone],
      flagged: annotation?.decision === 'flagged',
      amount: inspectionAmount(inspection),
    }
  })

  // Real configuration state, not decoration: each row reflects an env var the
  // server actually reads. «غير مضبوط» here is the same condition that makes
  // the payment routes answer 500 `not_configured`.
  const services = [
    { label: 'قاعدة البيانات', ok: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) },
    { label: 'Clerk للمصادقة', ok: Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) },
    { label: 'Moyasar للمدفوعات', ok: Boolean(process.env.MOYASAR_SECRET_KEY) },
    { label: 'Webhook الدفع', ok: Boolean(process.env.MOYASAR_WEBHOOK_SECRET) },
  ]

  // Every row links to the console section that actually resolves it, rather
  // than all four pointing at `/admin/inspections` — every row lands on the queue that
  // can actually resolve it.
  const attention = [
    { icon: <Clock3 size={14} />, label: 'طلبات تقديم فاحصين بانتظار المراجعة', value: pendingApplications, href: '/admin/inspector-applications' },
    { icon: <CarFront size={14} />, label: 'طلبات بانتظار العروض', value: stats.openInspections, href: '/admin/inspections' },
    { icon: <Gavel size={14} />, label: 'عروض معلّقة', value: stats.pendingOffers, href: '/admin/inspections' },
    { icon: <Flag size={14} />, label: 'تقارير معلَّمة للمراجعة', value: flagged.length, href: '/admin/inspections' },
  ].filter((item) => item.value > 0)

  return (
    <div className="flex flex-col gap-4">
      {/* ── Page header ── */}
      <header className="admin-page-header">
        <div>
          <span className="admin-page-kicker">
            <span className="admin-page-kicker-dot" />
            لوحة الإدارة
          </span>
          <h1>
            نظرة عامة على المنصة{' '}
            <span className="admin-section-count" style={{ verticalAlign: 'middle' }}>
              {formatArabicNumber(stats.inspections)} طلب
            </span>
          </h1>
          <p>متابعة شاملة لنشاط المستخدمين والفاحصين وطلبات الفحص.</p>
        </div>
        <div className="ov-head-actions">
          <span className="admin-page-badge">
            <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 5 }} />
            صلاحيات إدارية
          </span>
          <Link href="/admin/assistant" className="ov-head-btn is-ink">
            <Sparkles size={13} /> اسأل المساعد
          </Link>
          <Link href="/admin/reports" className="ov-head-btn is-ghost">
            <Download size={13} /> تصدير
          </Link>
        </div>
      </header>

      {/* ── What is stuck, before any totals ── */}
      <section className="admin-panel ov-stuck" aria-labelledby="stuck-title">
        <div className="ov-stuck-head">
          <div>
            <h2 id="stuck-title">متأخر ويحتاج تدخلك</h2>
            <p>طلبات وزيارات وتذاكر واقفة، الأقدم أول.</p>
          </div>
          <span className="admin-section-count">{formatArabicNumber(stuck.length)}</span>
        </div>
        {stuck.length === 0 ? (
          <p className="ui-filter-empty">ما فيه شيء متأخر الحين.</p>
        ) : (
          <FilterList
            className="admin-stuck-list"
            searchLabel="ابحث بالسيارة أو المدينة أو الرقم"
            searchFrom={8}
            tabs={[
              { key: 'request', label: 'طلبات' },
              { key: 'visit', label: 'زيارات' },
              { key: 'support', label: 'دعم' },
            ]}
            items={stuck.map((item) => ({
              id: `${item.kind}-${item.id}`,
              text: `${item.id} ${item.title} ${item.reason}`,
              tags: [item.kind],
              node: (
                <Link href={item.href} className="admin-stuck-row">
                  <span><strong>{item.reason}</strong><small>{item.title}</small></span>
                  <span className="admin-stuck-next">{item.next}</span>
                  <em>متأخر {lateLabel(item.lateBy)}</em>
                </Link>
              ),
            }))}
          />
        )}
      </section>

      {/* ── Primary KPIs ── */}
      <section className="admin-stats-grid" aria-label="ملخص النشاط">
        <div className="admin-stat-card">
          <span className="admin-stat-icon">
            <UsersRound size={16} />
          </span>
          <span className="admin-stat-label">إجمالي المستخدمين</span>
          <strong>{formatArabicNumber(stats.users)}</strong>
          <div className="ov-kpi-foot">
            <small>
              {formatArabicNumber(stats.customers)} عميل · {formatArabicNumber(stats.inspectors)} فاحص
            </small>
            <Sparkline values={newUsersWeek} />
          </div>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-icon">
            <CarFront size={16} />
          </span>
          <span className="admin-stat-label">طلبات الفحص</span>
          <strong>{formatArabicNumber(stats.inspections)}</strong>
          <div className="ov-kpi-foot">
            <small>{formatArabicNumber(stats.activeInspections)} قيد التنفيذ</small>
            <Sparkline values={week.map((point) => point.count)} />
          </div>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-icon">
            <Clock3 size={16} />
          </span>
          <span className="admin-stat-label">بانتظار الاعتماد</span>
          <strong>{formatArabicNumber(pendingApplications)}</strong>
          <div className="ov-kpi-foot">
            <small>طلبات انضمام فاحصين</small>
            <Sparkline values={[0, 0, 0, 0, 0, 0, pendingApplications]} brass />
          </div>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-icon">
            <FileText size={16} />
          </span>
          <span className="admin-stat-label">تقارير مرفوعة</span>
          <strong>{formatArabicNumber(stats.reports)}</strong>
          <div className="ov-kpi-foot">
            <small>{formatArabicNumber(stats.media)} ملف وسائط</small>
            <Sparkline values={week.map((point) => point.count)} />
          </div>
        </div>
      </section>

      {/* ── Recent requests + side column ── */}
      <div className="admin-main-grid">
        <div className="ov-col">
          <section className="admin-panel">
            <OrdersTable rows={orders} total={stats.inspections} />
          </section>

          <section className="admin-panel">
            <div className="ov-panel-head">
              <h3>الطلبات — آخر ٧ أيام</h3>
              <span className="ov-sum">
                {`الإجمالي ${formatArabicNumber(weekTotal)} · المتوسط ${formatArabicNumber(Math.round(weekTotal / 7))}/يوم`}
              </span>
            </div>
            <div className="ov-bars">
              {week.map((point) => (
                <div key={point.key} className={point.isToday ? 'is-today' : ''} tabIndex={0} aria-label={`${point.label}: ${point.count} طلب`}>
                  <span className="ov-bar-val">{formatArabicNumber(point.count)}</span>
                  <i style={{ height: `${Math.max(4, Math.round((point.count / weekPeak) * 100))}%` }} />
                  <span className="ov-bar-lbl">{point.label}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="ov-col">
          <section className="admin-panel admin-side-card">
            <h2>يحتاج انتباهك</h2>
            {attention.length === 0 ? (
              <div className="admin-empty" style={{ minHeight: 120 }}>
                <h3>لا شيء معلّقًا الآن</h3>
                <p>كل الطلبات مُعالجة.</p>
              </div>
            ) : (
              <ul>
                {attention.map((item) => (
                  <li key={item.label}>
                    <Link href={item.href} className="admin-attention-link">
                      <span>{item.icon}</span>
                      <span>{item.label}</span>
                      <strong>{formatArabicNumber(item.value)}</strong>
                      <ArrowLeft size={12} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="admin-event-stream">
            <div className="admin-event-stream-head">
              <h3>بث الأحداث</h3>
              <Link href="/admin/audit-logs" className="admin-section-count">
                السجل
              </Link>
            </div>
            {recentAudit.length === 0 ? (
              <p className="admin-footnote" style={{ padding: '18px 0', textAlign: 'center' }}>
                لا توجد أحداث مسجّلة بعد.
              </p>
            ) : (
              <ul className="admin-event-list">
                {recentAudit.map((event) => (
                  <li key={event.id} className="admin-event-row">
                    <span className={`admin-badge admin-badge-${auditEventTone(event.event_type)}`}>
                      {auditEventLabel(event.event_type)}
                    </span>
                    <span>{event.actor_id ? (nameById.get(event.actor_id) ?? '—') : 'النظام'}</span>
                    <time dir="ltr">
                      {formatArabicDate(event.created_at, { timeStyle: 'short', dateStyle: 'short' })}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* ── Extra density: standings, cities, month + services ── */}
      <div className="ov-row2">
        <section className="admin-panel">
          <div className="ov-panel-head">
            <h3>أفضل الفاحصين</h3>
            <span className="ov-sum">{`من آخر ${formatArabicNumber(inspections.length)} طلبًا`}</span>
          </div>
          {standings.length === 0 ? (
            <p className="ov-empty-row">ما فيه فحوصات مكتملة بعد.</p>
          ) : (
            <div className="ov-lead">
              {standings.map((item, index) => (
                <div key={item.id} className="ov-lead-row">
                  <span className="ov-rank">{formatArabicNumber(index + 1)}</span>
                  <div className="ov-lead-who">
                    <b>{item.name}</b>
                    <small>
                      {`${item.city} · ${formatArabicNumber(item.completed)} فحصًا`}
                    </small>
                  </div>
                  <div className="ov-track">
                    <i style={{ width: `${item.share}%` }} />
                  </div>
                  <span className="ov-lead-num">{formatArabicNumber(item.completed)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="ov-panel-head">
            <h3>المدن الأعلى طلبًا</h3>
            <span className="ov-sum">من الطلبات المحمَّلة</span>
          </div>
          {cities.length === 0 ? (
            <p className="ov-empty-row">لا توجد مدن بعد.</p>
          ) : (
            <div className="ov-city">
              {cities.map((city) => (
                <div key={city.city}>
                  <div className="ov-city-top">
                    <span>{city.city}</span>
                    <b>{formatArabicNumber(city.count)}</b>
                  </div>
                  <div className="ov-track">
                    <i style={{ width: `${city.share}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="ov-panel-head">
            <h3>{`إنجاز ${month.monthLabel}`}</h3>
            <span className="ov-sum">اكتمل / الإجمالي</span>
          </div>
          <div className="ov-goal">
            <div className="ov-goal-top">
              <b>
                {formatArabicNumber(month.completed)} <small>/ {formatArabicNumber(month.total)}</small>
              </b>
              <span>{formatArabicNumber(month.percent)}%</span>
            </div>
            <div className="ov-track">
              <i style={{ width: `${month.percent}%` }} />
            </div>
            <div className="ov-goal-note">
              قيد التنفيذ {formatArabicNumber(month.active)} · ملغي {formatArabicNumber(month.cancelled)}
            </div>
          </div>
          <div className="ov-sub">حالة الخدمات</div>
          <div className="ov-svc">
            {services.map((service) => (
              <div key={service.label} className={service.ok ? '' : 'is-warn'}>
                <span className={service.ok ? 'ov-svc-dot' : 'ov-svc-dot is-warn'} />
                {service.label}
                <span>{service.ok ? 'تعمل' : 'غير مضبوط'}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="ov-foot">
        <span className="ov-foot-sync">
          <ShieldCheck size={13} />
          بيانات العملاء وعناوين المركبات محمية — الوصول يُسجَّل في سجل التدقيق.
        </span>
        <div className="ov-foot-end">
          <LiveRefresh />
        </div>
      </div>
    </div>
  )
}
