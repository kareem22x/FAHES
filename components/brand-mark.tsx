/**
 * The «حبر ونحاس» brand mark: an ink tile with four viewfinder brackets and a
 * brass check. Inline SVG so it stays crisp at any size and follows the theme
 * (the old blue PNG belonged to the previous identity).
 *
 * `tone="ink"` (default) sits on paper and white surfaces; `tone="paper"` is
 * the reversed variant for dark ink surfaces (footer, admin sidebar, report cover).
 */
export default function BrandMark({
  className,
  tone = 'ink',
}: {
  className?: string
  /** Kept for backwards compatibility with earlier image-based callers. */
  priority?: boolean
  tone?: 'ink' | 'paper'
}) {
  const reversed = tone === 'paper'
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
      data-tone={tone}
    >
      <rect width="48" height="48" rx="13" fill={reversed ? '#F8F7F2' : '#0C1C21'} />
      <g
        stroke={reversed ? '#0C1C21' : '#F8F7F2'}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        opacity={reversed ? '0.45' : '0.5'}
      >
        <path d="M13 18.5v-4A1.5 1.5 0 0 1 14.5 13h4" />
        <path d="M29.5 13h4A1.5 1.5 0 0 1 35 14.5v4" />
        <path d="M35 29.5v4a1.5 1.5 0 0 1-1.5 1.5h-4" />
        <path d="M18.5 35h-4A1.5 1.5 0 0 1 13 33.5v-4" />
      </g>
      <path
        d="M18 24.4l4.4 4.5 8.2-9"
        fill="none"
        stroke={reversed ? '#8A5E2B' : '#D9B473'}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
