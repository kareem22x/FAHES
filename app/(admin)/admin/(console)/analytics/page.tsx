import { requireAdminPage } from '@/lib/admin/rbac'
import { getAnalyticsSummary, type AnalyticsSummary } from '@/lib/admin/extended-store'
import { GlassPanel, GlassCard, GlassBadge, EmptyState, Notice } from '@/components/admin/ui/glass'
import { TrendingUp, Users, CarFront, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminAnalyticsPage() {
  await requireAdminPage()

  let summary: AnalyticsSummary | null = null
  let error: string | null = null
  try {
    summary = await getAnalyticsSummary()
  } catch (e) {
    error = e instanceof Error ? e.message : 'خطأ غير معروف'
  }

  if (error || !summary) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="bad" title="تعذّر تحميل التحليلات">
          {error}
        </Notice>
      </div>
    )
  }

  const kpis = [
    { label: 'إجمالي الفحوصات', value: summary.totalInspections, icon: CarFront, tone: 'neutral' as const },
    { label: 'نسبة الإكمال', value: `${summary.completedRate}%`, icon: CheckCircle2, tone: 'good' as const },
    { label: 'نسبة الإلغاء', value: `${summary.cancellationRate}%`, icon: XCircle, tone: 'bad' as const },
    { label: 'إجمالي المستخدمين', value: summary.totalUsers, icon: Users, tone: 'neutral' as const },
    { label: 'الفاحصون النشطون', value: summary.activeInspectors, icon: TrendingUp, tone: 'good' as const },
    { label: 'بانتظار الاعتماد', value: summary.pendingApprovals, icon: AlertTriangle, tone: 'warn' as const },
  ]

  const maxTrend = Math.max(...summary.inspectionTrend.map((t) => t.count), 1)
  const maxCity = Math.max(...summary.cityDistribution.map((c) => c.count), 1)

  return (
    <div className="flex flex-col gap-4">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {kpis.map((kpi) => (
          <GlassPanel key={kpi.label} className="p-4">
            <div className="flex items-center gap-2 text-[#5c6c71]">
              <kpi.icon size={15} />
              <span className="text-[13px]">{kpi.label}</span>
            </div>
            <p className="mt-2 text-2xl font-semibold text-[#0c1c21]">{kpi.value}</p>
          </GlassPanel>
        ))}
      </div>

      {/* Alerts row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <GlassPanel className="p-4">
          <p className="text-[13px] text-[#5c6c71]">مخالفات غير محلولة</p>
          <p className="mt-1 text-xl font-semibold text-rose-600">{summary.violationCount}</p>
        </GlassPanel>
        <GlassPanel className="p-4">
          <p className="text-[13px] text-[#5c6c71]">تذاكر دعم مفتوحة</p>
          <p className="mt-1 text-xl font-semibold text-[#8a5e2b]">{summary.openTickets}</p>
        </GlassPanel>
      </div>

      {/* Trend chart */}
      <GlassCard title="اتجاه الفحوصات — آخر 14 يوم">
        {summary.inspectionTrend.length === 0 ? (
          <EmptyState>لا بيانات</EmptyState>
        ) : (
          <div className="flex items-end gap-1.5" style={{ height: '160px' }}>
            {summary.inspectionTrend.map((point) => {
              const barHeight = Math.max((point.count / maxTrend) * 100, 2)
              const completedHeight = maxTrend > 0 ? (point.completed / maxTrend) * 100 : 0
              return (
                <div key={point.date} className="trend-bar flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div className="relative w-full max-w-[28px]" style={{ height: `${barHeight}%` }}>
                      <div className="absolute bottom-0 left-0 w-full rounded-t bg-[#ead9c0]" style={{ height: `${barHeight}%` }} />
                      <div className="absolute bottom-0 left-0 w-full rounded-t bg-[#a8763a]" style={{ height: `${completedHeight}%` }} />
                    </div>
                  </div>
                  <span className="trend-x-label text-[13px] text-[#5c6c71]">{point.date.slice(5)}</span>
                </div>
              )
            })}
          </div>
        )}
        <div className="mt-3 flex gap-4 text-[13px] text-[#5c6c71]">
          <span className="flex items-center gap-1"><span className="inline-block size-2 rounded bg-[#a8763a]" /> مكتمل</span>
          <span className="flex items-center gap-1"><span className="inline-block size-2 rounded bg-[#ead9c0]" /> إجمالي</span>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* City distribution */}
        <GlassCard title="التوزيع الجغرافي للفحوصات">
          {summary.cityDistribution.length === 0 ? (
            <EmptyState>لا بيانات</EmptyState>
          ) : (
            <div className="flex flex-col gap-2.5">
              {summary.cityDistribution.map((item) => (
                <div key={item.city} className="flex items-center gap-3">
                  <span className="w-20 text-xs text-[#5c6c71]">{item.city}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#0c1c21] to-[#8a5e2b]"
                      style={{ width: `${(item.count / maxCity) * 100}%` }}
                    />
                  </div>
                  <span className="w-10 text-left text-xs font-medium text-[#0c1c21]">{item.count}</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Inspector performance */}
        <GlassCard title="أداء الفاحصين — الأعلى فحصًا">
          {summary.inspectorPerformance.length === 0 ? (
            <EmptyState>لا بيانات — جدول إحصائيات الفاحصين لم يُطبّق بعد</EmptyState>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>الفاحص</th>
                    <th>الإجمالي</th>
                    <th>المكتملة</th>
                    <th>التقييم</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.inspectorPerformance.map((insp) => (
                    <tr key={insp.name}>
                      <td className="font-medium text-[#0c1c21]"><span className="admin-cell-label">الفاحص</span>{insp.name}</td>
                      <td><span className="admin-cell-label">الإجمالي</span>{insp.total}</td>
                      <td><span className="admin-cell-label">المكتملة</span>{insp.completed}</td>
                      <td><span className="admin-cell-label">التقييم</span>
                        {insp.rating ? (
                          <GlassBadge tone={insp.rating >= 4 ? 'good' : insp.rating >= 3 ? 'warn' : 'bad'}>
                            {Number(insp.rating).toFixed(1)} ★
                          </GlassBadge>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  )
}
