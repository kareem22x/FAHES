'use client'

import dynamic from 'next/dynamic'
import type { LiveMapProps } from './live-map-canvas'

/**
 * Leaflet reads `window` while its module is evaluated, so it can never enter a
 * server component's graph. This wrapper is the only import site; the canvas
 * itself is browser-only. The loading state is the same dark field the tiles
 * will paint onto, so nothing flashes white underneath a dark app.
 */
const LiveMapCanvas = dynamic(() => import('./live-map-canvas'), {
  ssr: false,
  loading: () => (
    <div className="live-map-root live-map-loading" role="status" aria-live="polite">
      <span className="live-map-loading-dot" aria-hidden="true" />
      <span>جارٍ تحميل الخريطة…</span>
    </div>
  ),
})

export function LiveMap(props: LiveMapProps) {
  return <LiveMapCanvas {...props} />
}

export type { LiveMapProps }
