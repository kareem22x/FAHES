import { formatArabicNumber } from '@/lib/inspection-status'
import {
  expectedChecklistKeys,
  inspectionResultOptions,
  type InspectionHealthScore,
  type InspectionResult,
} from '@/lib/inspection-report'

/** One symbol and one tone per result, used everywhere in the report. */
const resultMarks: Record<InspectionResult, { tone: string; path: string }> = {
  'سليم': { tone: 'is-sound', path: 'M5 12.5l4.5 4.5L19 7.5' },
  'ملاحظة': { tone: 'is-note', path: 'M12 5v8.5M12 18.5v.01' },
  'متضرر': { tone: 'is-damaged', path: 'M6.5 6.5l11 11M17.5 6.5l-11 11' },
  'مرشوش': { tone: 'is-painted', path: 'M12 4c3.6 4.2 5.6 7 5.6 9.8a5.6 5.6 0 0 1-11.2 0C6.4 11 8.4 8.2 12 4z' },
  'مستبدل': { tone: 'is-replaced', path: 'M5 9h14l-3.5-3.5M19 15H5l3.5 3.5' },
  'غير معروف': { tone: 'is-unknown', path: 'M8.8 9.2a3.2 3.2 0 1 1 4.7 2.8c-1 .6-1.5 1.1-1.5 2.3M12 18.5v.01' },
}
/** An item the inspector left empty: a dash, never a check. */
const emptyMark = { tone: 'is-empty', path: 'M7 12h10' }

function markOf(result: string | null) {
  const known = inspectionResultOptions.find((option) => option === result)
  if (known) return resultMarks[known]
  return result === null ? emptyMark : resultMarks['غير معروف']
}

export function resultTone(result: string | null): string {
  return markOf(result).tone
}

export function ResultMark({ result }: { result: string | null }) {
  const { tone, path } = markOf(result)
  // The disc is drawn, not a CSS background: browsers drop backgrounds on paper.
  return (
    <svg viewBox="-7 -7 38 38" fill="none" className={`cu-mark ${tone}`} aria-hidden="true">
      <circle cx="12" cy="12" r="18" />
      <path d={path} />
    </svg>
  )
}

function verdict(findings: number, total: number) {
  if (findings === 0) return `كل البنود المسجلة (${formatArabicNumber(total)}) نتيجتها «سليم»`
  const count = findings === 1 ? 'بند واحد' : findings === 2 ? 'بندين' : `${formatArabicNumber(findings)} ${findings <= 10 ? 'بنود' : 'بند'}`
  return `راجع ${count} قبل ما تقرر`
}

export default function InspectionHealthVisualization({
  health,
  results,
  findingsCount,
}: {
  health: InspectionHealthScore
  /** Recorded result per checklist key; a missing key means nothing was recorded. */
  results: Record<string, string>
  findingsCount: number
}) {
  const total = expectedChecklistKeys.length
  const tally = [...inspectionResultOptions, null].map((result) => ({
    result,
    count: expectedChecklistKeys.filter((key) => (results[key] ?? null) === result).length,
  })).filter(({ count }) => count > 0)

  return (
    <section className="cu-result" aria-labelledby="result-title">
      <div className="cu-result-copy" data-pdf-keep>
        <h2 id="result-title">{verdict(findingsCount, total)}</h2>
        <p>
          {findingsCount === 0
            ? 'هذا حسب المعاينة الظاهرية وقت الفحص، وما يعني أن السيارة خالية من العيوب.'
            : `${formatArabicNumber(findingsCount)} من ${formatArabicNumber(total)} بندًا نتيجتها غير «سليم» أو ما سُجلت.`}
        </p>
        {/* The list below says the same in words. */}
        <div className="cu-result-bar" aria-hidden="true">
          {tally.map(({ result, count }) => <span key={result ?? 'empty'} className={resultTone(result)} style={{ flexGrow: count }} />)}
        </div>
        <ul className="cu-result-tally">
          {tally.map(({ result, count }) => (
            <li key={result ?? 'empty'} className={resultTone(result)}><ResultMark result={result} /> {result ?? 'غير مسجل'} <b>{formatArabicNumber(count)}</b></li>
          ))}
        </ul>
      </div>

      <div className="cu-result-rule" data-pdf-keep>
        <p>
          <strong>{health.score === null ? 'لا تتوفر بنود قابلة للحساب.' : `المؤشر الاسترشادي ${formatArabicNumber(health.score)}٪`}</strong>
          {' '}احتُسب من {formatArabicNumber(health.assessedItems)} بندًا: «سليم» 100، «ملاحظة» 50، «متضرر» 0. لا يمثل تشخيصًا ميكانيكيًا أو تقييمًا معتمدًا للمركبة.
          {(health.excluded.painted + health.excluded.replaced + health.excluded.unknown) > 0 && ' «مرشوش» و«مستبدل» و«غير معروف» ظاهرة في التقرير لكنها مستبعدة من المؤشر.'}
        </p>
      </div>
    </section>
  )
}
