import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './live.css'

export const metadata: Metadata = {
  title: 'فاحص لايف | فحص سيارة فوري في الدمام',
  description:
    'اطلب فاحص سيارات في الدمام وتابع وصوله لحظة بلحظة، من القبول إلى تقرير الفحص النهائي.',
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#09090b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
}

export default function LiveLayout({ children }: { children: ReactNode }) {
  return children
}
