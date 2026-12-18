import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { requireRoles } from '@/lib/auth'
import { getCustomerRequests } from '@/lib/customer-data'
import { getInspectionReport } from '@/lib/inspection-report-store'
import { computeInspectionHealthScore, inspectionSections, listInspectionFindings } from '@/lib/inspection-report'
import { formatArabicNumber } from '@/lib/inspection-status'
import { ResultMark, resultTone } from '@/components/modules/reports/inspection-health-visualization'

export const metadata = { title: 'مقارنة تقريرين' }

/** `getInspectionReport` returns nothing unless this customer owns the report and it was sent. */
async function loadReport(customerId: string, id: string | string[] | undefined) {
  if (typeof id !== 'string' || !id) return null
  const [requests, report] = await Promise.all([
    getCustomerRequests(customerId),
    getInspectionReport({ inspectionId: id, requesterId: customerId, role: 'customer' }),
  ])
  const request = requests.find((item) => item.id === id)
  if (!request || !report) return null
  const checklist: Record<string, string> = {}
  if (report.checklist && typeof report.checklist === 'object' && !Array.isArray(report.checklist)) {
    for (const [key, value] of Object.entries(report.checklist)) if (typeof value === 'string') checklist[key] = value
  }
  return {
    id,
    name: `${request.vehicle.make} ${request.vehicle.model} ${request.vehicle.year}`,
    mileage: request.vehicle.mileage,
    checklist,
    health: computeInspectionHealthScore(checklist),
    findings: listInspectionFindings(checklist).length,
    damaged: Object.values(checklist).filter((result) => result === 'متضرر').length,
    files: report.media.length,
  }
}

type LoadedReport = NonNullable<Awaited<ReturnType<typeof loadReport>>>

function ItemResult({ result }: { result: string | undefined }) {
  return <span className={`cu-result-label ${resultTone(result ?? null)}`}><ResultMark result={result ?? null} /> {result ?? 'غير مسجل'}</span>
}

export default async function CompareReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string | string[]; b?: string | string[] }>
}) {
  const session = await requireRoles(['customer'])
  const params = await searchParams
  const same = params.a === params.b
  const [first, second] = await Promise.all([
    loadReport(session.sub, params.a),
    same ? null : loadReport(session.sub, params.b),
  ])

  if (!first || !second) {
    return (
      <div className="app-page">
        <div className="app-empty is-panel">
          <strong>{same ? 'اخترت نفس التقرير مرتين' : 'ما قدرنا نفتح التقريرين'}</strong>
          <p>ارجع لتقاريرك واختر تقريرين مختلفين.</p>
          <Link href="/dashboard/reports" className="btn btn-primary btn-sm">تقاريري</Link>
        </div>
      </div>
    )
  }

  const cars: LoadedReport[] = [first, second]
  const facts: { label: string; value: (car: LoadedReport) => string }[] = [
    { label: 'المؤشر', value: (car) => car.health.score === null ? 'غير محسوب' : `${formatArabicNumber(car.health.score)}٪ من ${formatArabicNumber(car.health.assessedItems)} بند` },
    { label: 'بنود غير سليمة', value: (car) => formatArabicNumber(car.findings) },
    { label: 'منها «متضرر»', value: (car) => formatArabicNumber(car.damaged) },
    { label: 'الممشى', value: (car) => car.mileage === null ? 'غير مذكور' : `${formatArabicNumber(car.mileage)} كم` },
    { label: 'الصور والملفات', value: (car) => formatArabicNumber(car.files) },
  ]
  const sections = inspectionSections.flatMap((section) => {
    const items = section.items
      .map((item) => ({ ...item, key: `${section.id}:${item.id}` }))
      .filter(({ key }) => first.checklist[key] !== second.checklist[key])
    return items.length > 0 ? [{ ...section, items }] : []
  })
  const sharedFindings = inspectionSections.flatMap((section) => section.items
    .map((item) => ({ key: `${section.id}:${item.id}`, label: `${section.title}: ${item.label}` }))
    .filter(({ key }) => first.checklist[key] === second.checklist[key] && first.checklist[key] !== 'سليم')
    .map((item) => ({ ...item, result: first.checklist[item.key] })))

  const head = (
    <thead>
      <tr>
        <th scope="col">المقارنة</th>
        {cars.map((car) => <th key={car.id} scope="col"><Link href={`/dashboard/inspections/${encodeURIComponent(car.id)}`}>{car.name}</Link></th>)}
      </tr>
    </thead>
  )

  return (
    <div className="app-page">
      <section className="app-page-head">
        <div>
          <h2>مقارنة تقريرين</h2>
          <p>المقارنة من النتائج اللي سجلها الفاحص لكل سيارة، وما تقول لك أي سيارة تشتري.</p>
        </div>
        <Link href="/dashboard/reports" className="cu-link"><ArrowRight size={16} /> كل التقارير</Link>
      </section>

      <section className="app-panel" aria-labelledby="facts-title">
        <h2 id="facts-title">الملخص</h2>
        <table className="cu-compare">
          {head}
          <tbody>
            {facts.map((fact) => (
              <tr key={fact.label}><th scope="row">{fact.label}</th>{cars.map((car) => <td key={car.id}>{fact.value(car)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="app-panel" aria-labelledby="diff-title">
        <h2 id="diff-title">البنود المختلفة</h2>
        {sections.length === 0 ? <p>نتائج البنود متطابقة في التقريرين.</p> : (
          <table className="cu-compare">
            {head}
            {sections.map((section) => (
              <tbody key={section.id}>
                <tr className="cu-compare-section"><th scope="rowgroup" colSpan={3}>{section.title}</th></tr>
                {section.items.map((item) => (
                  <tr key={item.key}><th scope="row">{item.label}</th>{cars.map((car) => <td key={car.id}><ItemResult result={car.checklist[item.key]} /></td>)}</tr>
                ))}
              </tbody>
            ))}
          </table>
        )}
      </section>

      {sharedFindings.length > 0 && (
        <section className="app-panel" aria-labelledby="shared-title">
          <h2 id="shared-title">غير سليم في السيارتين</h2>
          <ul className="cu-compare-shared">
            {sharedFindings.map((item) => <li key={item.key}><span>{item.label}</span><ItemResult result={item.result} /></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
