'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { Home, ScanLine } from 'lucide-react'
import type { PhotoSlotDefinition } from '@/lib/live/data'
import { LiveProvider, useLive } from '@/lib/live/live-provider'
import { ClientView } from './client-view'
import { EvidenceCamera } from './evidence-camera'
import { InspectorView } from './inspector-view'
import { LiveMap } from './live-map'
import { OfferModal } from './offer-modal'
import { RoleSwitch } from './role-switch'

/**
 * The `/live` surface.
 *
 * Everything is positioned inside `.live-frame`: the sheet, the offer overlay
 * and the camera are siblings of the map, not portals to `<body>`. That is what
 * keeps a 430 px phone frame intact in a desktop browser instead of letting
 * full-screen overlays escape to the edges of the window.
 */
function LiveSurface() {
  const { state, dispatch } = useLive()
  const [captureSlot, setCaptureSlot] = useState<PhotoSlotDefinition | null>(null)

  return (
    <div className="live-root" dir="rtl">
      <div className="live-ambient" aria-hidden="true" />

      <main className="live-frame" aria-label="فاحص لايف">
        <h1 className="live-sr-only">فاحص لايف — اطلب فحص سيارة فوريًا في الدمام</h1>

        <LiveMap
          role={state.role}
          request={state.request}
          offer={state.offer}
          fleet={state.fleet}
        />

        <header className="live-topbar">
          <div className="live-topbar-start">
            <div className="live-brand live-glass">
              <span className="live-brand-mark" aria-hidden="true">
                <ScanLine size={15} />
              </span>
              <span className="live-brand-copy">
                <strong>فاحص</strong>
                <small>LIVE</small>
              </span>
              <span className="live-brand-signal">
                <i aria-hidden="true" />
                مباشر
              </span>
            </div>

            <Link className="live-home live-glass" href="/" prefetch={false} aria-label="العودة إلى الرئيسية">
              <Home size={15} aria-hidden="true" />
            </Link>
          </div>

          <RoleSwitch />
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={state.role}
            className="live-stage"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {state.role === 'client' ? (
              <ClientView />
            ) : (
              <InspectorView onCapturePhoto={setCaptureSlot} />
            )}
          </motion.div>
        </AnimatePresence>

        <OfferModal />

        {captureSlot && state.request && (
          <EvidenceCamera
            slot={captureSlot}
            request={state.request}
            onClose={() => setCaptureSlot(null)}
            onCapture={(photo) => {
              dispatch({ type: 'add-photo', photo })
              setCaptureSlot(null)
            }}
          />
        )}
      </main>
    </div>
  )
}

export function LiveApp() {
  return (
    <LiveProvider>
      <LiveSurface />
    </LiveProvider>
  )
}
