import { sparklinePoints } from '@/lib/admin/overview-insights'

/**
 * Tiny 7-point trend line for the KPI cards.
 *
 * Server-rendered SVG (no chart library, no client JS): the values are already
 * on the page as counts, and a 70×24 polyline is cheaper than mounting Recharts
 * four times for four lines that carry no axes or labels. Purely decorative —
 * `aria-hidden`, with the real numbers sitting right next to it.
 */
export function Sparkline({ values, brass = false }: { values: readonly number[]; brass?: boolean }) {
  const points = sparklinePoints(values)
  if (!points) return null
  return (
    <svg className={brass ? 'ov-spark is-brass' : 'ov-spark'} viewBox="0 0 70 24" aria-hidden="true">
      <polyline points={points} />
    </svg>
  )
}
