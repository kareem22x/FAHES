'use client'

import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'

/**
 * The client's bottom sheet.
 *
 * Deliberately not a portal: everything in `/live` lives inside the 430 px
 * frame, and a portal to `<body>` would escape it on desktop. The sheet is an
 * absolutely-positioned sibling of the map, which also keeps the map's own
 * stacking context from swallowing it.
 */
export function BottomSheet({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="live-sheet-layer"
          className="live-sheet-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <button
            type="button"
            className="live-sheet-scrim"
            aria-label="إغلاق اللوحة"
            onClick={onClose}
          />

          <motion.section
            className="live-sheet"
            role="dialog"
            aria-label={label}
            initial={{ y: '104%' }}
            animate={{ y: 0 }}
            exit={{ y: '104%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 34, mass: 0.9 }}
          >
            <div className="live-sheet-handle-row">
              <button
                type="button"
                className="live-sheet-handle"
                aria-label="تصغير اللوحة"
                onClick={onClose}
              />
              <button
                type="button"
                className="live-sheet-close"
                aria-label="إغلاق"
                onClick={onClose}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="live-sheet-body">{children}</div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
