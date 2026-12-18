import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { requireRoles } from '@/lib/auth'
import { getCustomerRequests } from '@/lib/customer-data'
import { formatArabicDate, formatArabicNumber } from '@/lib/inspection-status'
import { getInspectionReport } from '@/lib/inspection-report-store'
import {
  buildSellerQuestion,
  computeInspectionHealthScore,
  computeInspectionSectionHealth,
  inspectionItemGuides,
  inspectionSectionPhotoCategory,
  inspectionSections,
  listInspectionFindings,
  splitReportNotes,
  type InspectionSectionHealth,
} from '@/lib/inspection-report'
import type { Json } from '@/lib/supabase/database.types'
import PrintReportButton from '@/components/modules/reports/print-report-button'
import BrandMark from '@/components/brand-mark'
import ExportReportPdfButton, { CopySellerQuestionsButton } from '@/components/modules/reports/export-report-pdf-button'
import InspectionHealthVisualization, { ResultMark, resultTone } from '@/components/modules/reports/inspection-health-visualization'
import ReportMediaGallery from '@/components/modules/reports/report-media-gallery'
// Relative until this file is committed: the build refuses `@/` imports git does not track.
import ReportResultsFilter from '../../../../components/modules/reports/report-results-filter'
import { bookingFocusOptions, splitBookingFocus, splitBookingNotes } from '@/types/booking'

export const metadata = { title: 'تقرير الفحص' }

function checklistRecord(value: Json): { [key: string]: Json | undefined } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return value
}

function Info({ label, value }: { label: string; value: string }) {
  return <div data-pdf-keep><dt>{label}</dt><dd>{value}</dd></div>
}

/** Says how many items the figure rests on: 100٪ of one item is not a clean section. */
function sectionIndicator(section: InspectionSectionHealth | undefined): string {
  if (!section || section.score === null) return 'خارج المؤشر'
  const { assessedItems, score } = section
  const items = assessedItems === 1 ? 'بند واحد' : assessedItems === 2 ? 'بندين' : `${formatArabicNumber(assessedItems)} بنود`
  return `المؤشر ${formatArabicNumber(score)}٪ من ${items}`
}

/** The dial mark and the word beside it, so a result never depends on colour. */
function Result({ result }: { result: string | null }) {
  return <b className="cu-result-label"><ResultMark result={result} /> {result ?? 'غير مسجل'}</b>
}

export default async function CustomerInspectionReportPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await requireRoles(['customer'])
  const { id } = await params
  const [orders, report] = await Promise.all([
    getCustomerRequests(session.sub),
    getInspectionReport({ inspectionId: id, requesterId: session.sub, role: 'customer' }),
  ])
  const inspection = orders.find((item) => item.id === id)
  if (!inspection || inspection.status !== 'completed' || !report) notFound()

  const inspectorName = inspection.offers.find((offer) => offer.id === inspection.acceptedOfferId)?.inspectorName
  const checklist = checklistRecord(report.checklist)
  const checklistResults: Record<string, string> = {}
  for (const [key, value] of Object.entries(checklist)) {
    if (typeof value === 'string') checklistResults[key] = value
  }
  const health = computeInspectionHealthScore(checklistResults)
  const sectionHealth = computeInspectionSectionHealth(checklistResults)
  const totalItems = inspectionSections.reduce((sum, section) => sum + section.items.length, 0)
  const recordedItems = inspectionSections.reduce(
    (sum, section) => sum + section.items.filter((item) => typeof checklist[`${section.id}:${item.id}`] === 'string').length,
    0,
  )
  const findings = listInspectionFindings(checklistResults)
  const { itemNotes, general: inspectorNotes } = splitReportNotes(report.notes)
  const { focus, rest: customerNotes } = splitBookingFocus(splitBookingNotes(inspection.notes).text)
  const photoCounts = new Map<string, number>()
  for (const file of report.media) photoCounts.set(file.category, (photoCounts.get(file.category) ?? 0) + 1)
  // The section name goes with the label: «المؤشرات الظاهرة» alone means nothing to a seller.
  const sellerQuestions = findings.flatMap((finding) => finding.result === null ? [] : [{
    key: finding.key,
    text: buildSellerQuestion(`${finding.sectionTitle}: ${finding.label}`, finding.result),
  }])
  const sellerQuestionsText = [
    `${inspection.vehicle.make} ${inspection.vehicle.model} ${inspection.vehicle.year}`,
    'أسئلة للبائع حسب تقرير الفحص:',
    '',
    ...sellerQuestions.map((question, index) => `${formatArabicNumber(index + 1)}. ${question.text}`),
  ].join('\n')

  // What the customer asked for, answered from the same section of the checklist.
  const focusAnswers = focus.map((name) => {
    const sectionId = bookingFocusOptions.find((option) => option.name === name)?.section
    const section = inspectionSections.find((item) => item.id === sectionId)
    const notSound = findings.filter((finding) => finding.key.startsWith(`${sectionId}:`))
    const recorded = section?.items.filter((item) => checklistResults[`${sectionId}:${item.id}`]).length ?? 0
    return {
      name,
      sectionId,
      sound: recorded === section?.items.length && notSound.length === 0,
      answer: recorded === 0 ? 'ما سُجلت نتيجة'
        : notSound.length > 0 ? notSound.map((finding) => `${finding.label}: ${finding.result ?? 'غير مسجل'}`).join('، ')
        : 'كل بنوده سليمة وقت الفحص',
    }
  })

  const jumps = [
    ...(findings.length > 0 ? [{ href: '#findings', label: 'البنود' }] : []),
    { href: '#media', label: 'الصور' },
    ...(sellerQuestions.length > 0 ? [{ href: '#questions', label: 'الأسئلة' }] : []),
    { href: '#results', label: 'النتائج' },
    { href: '#vehicle', label: 'السيارة' },
  ]

  return (
    <div id="inspection-report-content" className="app-page app-printable-report cu-page cu-report">
      <header className="cu-report-head">
        <div className="cu-report-head-main">
          <span className="cu-report-kicker">تقرير فحص سيارة · فاحص</span>
          <h2>{inspection.vehicle.make} {inspection.vehicle.model} {inspection.vehicle.year}</h2>
          <p>
            رقم الطلب <bdi dir="ltr">{inspection.id}</bdi> · {inspection.city}، {inspection.district} ·
            {' '}وقت الإرسال {report.submittedAt ? formatArabicDate(report.submittedAt) : '—'}
          </p>
        </div>
        <span className="cu-report-stamp" aria-hidden="true">
          <BrandMark className="cu-report-stamp-mark" tone="paper" />
          فاحص
          <small>تقرير فحص</small>
        </span>
        <div className="app-report-actions" data-html2canvas-ignore="true">
          <ExportReportPdfButton inspectionId={inspection.id} />
          <PrintReportButton />
          <Link href="/dashboard/reports" className="cu-link"><ArrowRight size={16} /> كل التقارير</Link>
        </div>
      </header>

      <InspectionHealthVisualization health={health} results={checklistResults} findingsCount={findings.length} />

      {/* Nothing in the report is collapsed: printing and the PDF capture the page as it
          stands. On a phone this bar does the job of getting around instead. */}
      <nav className="cu-jump" aria-label="أقسام التقرير" data-html2canvas-ignore="true">
        {jumps.map(({ href, label }) => <a key={href} href={href}>{label}</a>)}
      </nav>

      <div className="app-columns cu-report-columns">
        <div className="cu-stack">
          {(focusAnswers.length > 0 || customerNotes) && (
            <section className="app-panel" aria-labelledby="asked-title">
              <header className="app-panel-head" data-pdf-keep>
                <div><h2 id="asked-title">اللي طلبته من الفاحص</h2></div>
              </header>
              {focusAnswers.length > 0 && (
                <dl className="cu-asked">
                  {focusAnswers.map((item) => (
                    <div key={item.name} data-pdf-keep className={item.sound ? 'is-sound' : 'is-note'}>
                      <dt><a href={`#section-${item.sectionId}`}>{item.name}</a></dt>
                      <dd>{item.answer}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {customerNotes && <p className="cu-asked-note"><strong>ملاحظتك:</strong> {customerNotes}</p>}
            </section>
          )}

          {findings.length > 0 && (
            <section id="findings" className="app-panel" aria-labelledby="findings-title">
              <header className="app-panel-head" data-pdf-keep>
                <div><h2 id="findings-title">ابدأ بهذه البنود</h2><p>الترتيب حسب نتيجة الفاحص، مو درجة خطورة.</p></div>
              </header>
              <ul className="cu-findings">
                {findings.map((finding) => (
                  <li key={finding.key} data-pdf-keep className={resultTone(finding.result)}>
                    <div className="cu-finding-text">
                      <strong>{finding.label}</strong>
                      <small>{finding.sectionTitle}</small>
                      {itemNotes[finding.key] && <p>{itemNotes[finding.key]}</p>}
                      {inspectionItemGuides[finding.key] && (
                        <details data-html2canvas-ignore="true">
                          <summary>وش يعني هذا؟</summary>
                          <p>{inspectionItemGuides[finding.key].meaning}</p>
                        </details>
                      )}
                    </div>
                    <Result result={finding.result} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="media" className="app-panel" aria-labelledby="media-title">
            <header className="app-panel-head" data-pdf-keep>
              <div><h2 id="media-title">مرفقات الفحص</h2><p>صور وفيديو وملفات PDF خاصة بروابط مؤقتة، لا تشاركها خارج حسابك.</p></div>
            </header>
            <ReportMediaGallery media={report.media} inspectionId={inspection.id} />
          </section>

          {sellerQuestions.length > 0 && (
            <section id="questions" className="app-panel cu-questions" aria-labelledby="seller-questions-title">
              <header className="app-panel-head" data-pdf-keep>
                <div>
                  <h2 id="seller-questions-title">اسأل البائع</h2>
                  <p>سؤال جاهز لكل بند سُجلت له نتيجة غير «سليم». انسخها وأرسلها له.</p>
                </div>
                <CopySellerQuestionsButton text={sellerQuestionsText} />
              </header>
              <ol>
                {sellerQuestions.map((question, index) => (
                  <li key={question.key} data-pdf-keep>
                    <span aria-hidden="true">{formatArabicNumber(index + 1)}</span>
                    <p>{question.text}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section id="results" className="app-panel" aria-labelledby="results-title">
            <header className="app-panel-head" data-pdf-keep>
              <div>
                <h2 id="results-title">نتائج بنود الفحص</h2>
                <p>سجّل الفاحص {formatArabicNumber(recordedItems)} من {formatArabicNumber(totalItems)} بندًا في المعاينة الظاهرية.</p>
              </div>
            </header>

            <ReportResultsFilter total={totalItems} findings={findings.length}>
            <ol className="cu-checklist">
              {inspectionSections.map((section, index) => {
                const indicator = sectionIndicator(sectionHealth.find((item) => item.id === section.id))
                const photos = inspectionSectionPhotoCategory[section.id]
                const photoCount = photos ? photoCounts.get(photos) ?? 0 : 0
                const allSound = section.items.every((item) => checklistResults[`${section.id}:${item.id}`] === 'سليم')
                return (
                  <li key={section.id} id={`section-${section.id}`} data-pdf-keep className={allSound ? 'is-all-sound' : undefined}>
                    <h3>
                      <span>{formatArabicNumber(index + 1)}. {section.title}</span>
                      <small>{allSound ? 'كلها سليمة' : indicator}</small>
                      {photos && photoCount > 0 && (
                        <a className="cu-section-photos" href={`#photos-${photos.replace(/\s+/g, '-')}`} data-html2canvas-ignore="true">الصور ({formatArabicNumber(photoCount)})</a>
                      )}
                    </h3>
                    <ul>
                      {section.items.map((item) => {
                        const result = checklistResults[`${section.id}:${item.id}`] ?? null
                        return <li key={item.id} className={resultTone(result)}><span>{item.label}{itemNotes[`${section.id}:${item.id}`] && <em>{itemNotes[`${section.id}:${item.id}`]}</em>}</span><Result result={result} /></li>
                      })}
                    </ul>
                  </li>
                )
              })}
            </ol>
            </ReportResultsFilter>

            {inspectorNotes && (
              <div className="cu-inspector-note">
                <h3>ملاحظات الفاحص</h3>
                <p>{inspectorNotes}</p>
              </div>
            )}
          </section>
        </div>

        <aside className="app-aside">
          <section id="vehicle" className="app-panel" aria-labelledby="vehicle-title">
            <header className="app-panel-head" data-pdf-keep>
              <div>
                <h2 id="vehicle-title">بيانات المركبة</h2>
                {/* Not «موثّق»: these values come from the customer, not the inspector. */}
                <p>كما أدخلتها أنت في الطلب. طابقها مع صور العداد واللوحة في المرفقات.</p>
              </div>
            </header>
            <dl className="cu-info">
              <Info label="المركبة" value={`${inspection.vehicle.make} ${inspection.vehicle.model}`} />
              <Info label="سنة الصنع" value={String(inspection.vehicle.year)} />
              <Info label="العداد" value={inspection.vehicle.mileage !== null ? `${formatArabicNumber(inspection.vehicle.mileage)} كم` : 'غير مذكور'} />
              <Info label="اللون" value={inspection.vehicle.color || 'غير مذكور'} />
              <Info label="رقم اللوحة" value={inspection.vehicle.plateNumber || 'غير مذكور'} />
              <Info label="رقم الهيكل" value={inspection.vehicle.vin || 'غير مذكور'} />
              {inspectorName && <Info label="الفاحص" value={inspectorName} />}
              <Info label="نوع الفحص" value={inspection.services.join('، ') || 'فحص شامل'} />
              <Info label="موقع السيارة" value={[`${inspection.city}، ${inspection.district}`, inspection.address].filter(Boolean).join('، ')} />
            </dl>
          </section>

          <section className="app-panel">
            <h2>حدود التقرير</h2>
            <p>التقرير يعكس ملاحظات المعاينة المسجلة وقت الفحص، ولا يُعد ضمانًا لحالة المركبة أو بديلًا عن تقييم مركز صيانة متخصص.</p>
          </section>
        </aside>
      </div>
    </div>
  )
}
