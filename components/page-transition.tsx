'use client'

import { AnimatePresence, motion } from 'motion/react'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import BrandMark from '@/components/brand-mark'
import { EASE_OUT_EXPO, fadeVariants, pageVariants } from '@/components/motion/motion-presets'
import { NAVIGATION_START_EVENT } from '@/lib/navigation'

/**
 * How long a navigation may take before the branded overlay appears.
 *
 * Prefetched App Router navigations settle in well under 100ms. Showing the
 * overlay on every click made it flash for a frame and then vanish — so the
 * transition read as a glitch instead of a transition. The top progress bar
 * (below) is the instant feedback; the overlay is reserved for slow routes.
 */
const LOADER_DELAY = 320
const MINIMUM_LOADER_DURATION = 420
const MAXIMUM_LOADER_DURATION = 3_000
/** How long the completed progress bar lingers before fading out. */
const PROGRESS_DONE_MS = 420

type NavPhase = 'idle' | 'pending' | 'done'

type NetworkInformation = {
  effectiveType?: string
  rtt?: number
  saveData?: boolean
}

function loaderDelayForConnection() {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
  if (connection?.saveData || connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g' || (connection?.rtt ?? 0) > 500) {
    return 0
  }
  if (connection?.effectiveType === '3g' || (connection?.rtt ?? 0) > 200) return 120
  return LOADER_DELAY
}

function isRouteChange(href: string, currentPath: string) {
  try {
    const destination = new URL(href, window.location.href)
    return destination.origin === window.location.origin && destination.pathname !== currentPath
  } catch {
    return false
  }
}

/**
 * App-shell routes host `position: fixed` children (mobile bottom bars, sheets,
 * toasts). A transform on an ancestor turns it into their containing block, so
 * those routes fade only — never slide.
 */
function isAppRoute(pathname: string) {
  return /^\/(dashboard|inspector|admin|account|support|requests)(\/|$)/.test(pathname)
}

/**
 * Handles internal links and browser history:
 *
 * - A brass progress hairline starts the instant a navigation begins and
 *   completes when the route settles. It is the feedback every visitor sees,
 *   including on instant prefetched navigations.
 * - A branded overlay appears only if the navigation is still pending after
 *   `LOADER_DELAY`, and stays long enough to read.
 * - The new page fades and rises in (fade only on app-shell routes).
 *
 * No loader is shown on the initial render, external links, same-page anchors,
 * modified clicks or hash-only links.
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/'
  const pathnameRef = useRef(pathname)
  const pendingRef = useRef(false)
  const startedAtRef = useRef(0)
  const visibleAtRef = useRef(0)
  const displayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const progressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [loading, setLoading] = useState(false)
  const [phase, setPhase] = useState<NavPhase>('idle')

  const clearTimers = useCallback(() => {
    if (displayTimerRef.current) clearTimeout(displayTimerRef.current)
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current)
    displayTimerRef.current = null
    hideTimerRef.current = null
    safetyTimerRef.current = null
  }, [])

  const resetProgress = useCallback(() => {
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current)
    progressTimerRef.current = null
    setPhase('idle')
  }, [])

  const hideLoader = useCallback(() => {
    clearTimers()
    pendingRef.current = false
    visibleAtRef.current = 0
    setLoading(false)
    resetProgress()
  }, [clearTimers, resetProgress])

  const finishNavigation = useCallback(() => {
    if (!pendingRef.current) return
    pendingRef.current = false
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current)
    safetyTimerRef.current = null
    if (displayTimerRef.current) {
      clearTimeout(displayTimerRef.current)
      displayTimerRef.current = null
    }

    // Complete the progress bar, then fade it out.
    setPhase('done')
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current)
    progressTimerRef.current = setTimeout(() => setPhase('idle'), PROGRESS_DONE_MS)

    if (visibleAtRef.current === 0) {
      // The overlay never appeared: nothing to keep on screen.
      return
    }
    const elapsed = performance.now() - startedAtRef.current
    const remaining = Math.min(
      Math.max(0, MINIMUM_LOADER_DURATION - (performance.now() - visibleAtRef.current)),
      Math.max(0, MAXIMUM_LOADER_DURATION - elapsed),
    )
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    hideTimerRef.current = setTimeout(() => {
      visibleAtRef.current = 0
      setLoading(false)
    }, remaining)
  }, [])

  const startNavigation = useCallback(() => {
    if (pendingRef.current) return
    clearTimers()
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current)
    progressTimerRef.current = null
    pendingRef.current = true
    startedAtRef.current = performance.now()
    setPhase('pending')
    displayTimerRef.current = setTimeout(() => {
      if (pendingRef.current) {
        visibleAtRef.current = performance.now()
        setLoading(true)
      }
      displayTimerRef.current = null
    }, loaderDelayForConnection())
    safetyTimerRef.current = setTimeout(hideLoader, MAXIMUM_LOADER_DURATION)
  }, [clearTimers, hideLoader])

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (!(event.target instanceof Element)) return

      const anchor = event.target.closest<HTMLAnchorElement>('a[href]')
      if (!anchor || anchor.hasAttribute('download') || anchor.getAttribute('aria-disabled') === 'true') return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.relList.contains('external')) return
      if (isRouteChange(anchor.href, pathnameRef.current)) startNavigation()
    }
    const handleHistory = () => {
      if (isRouteChange(window.location.href, pathnameRef.current)) startNavigation()
    }
    const handleProgrammaticNavigation = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'string') return
      if (isRouteChange(event.detail, pathnameRef.current)) startNavigation()
    }

    document.addEventListener('click', handleClick, true)
    window.addEventListener('popstate', handleHistory)
    window.addEventListener(NAVIGATION_START_EVENT, handleProgrammaticNavigation)
    return () => {
      document.removeEventListener('click', handleClick, true)
      window.removeEventListener('popstate', handleHistory)
      window.removeEventListener(NAVIGATION_START_EVENT, handleProgrammaticNavigation)
      clearTimers()
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current)
    }
  }, [clearTimers, startNavigation])

  useEffect(() => {
    if (pathnameRef.current === pathname) return
    pathnameRef.current = pathname
    // A hash destination (/#faq) must keep the browser's scroll to the target;
    // every other navigation starts at the top of the new page.
    if (!window.location.hash) window.scrollTo(0, 0)
    finishNavigation()
  }, [finishNavigation, pathname])

  const variants = isAppRoute(pathname) ? fadeVariants : pageVariants

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          className="page-transition"
          variants={variants}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {children}
        </motion.div>
      </AnimatePresence>

      {/* Instant navigation feedback: a brass hairline that fills from the right. */}
      <AnimatePresence>
        {phase !== 'idle' && (
          <motion.div
            key="route-progress"
            className="route-progress"
            aria-hidden="true"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.22, ease: 'easeOut' } }}
          >
            <motion.span
              initial={{ scaleX: 0 }}
              animate={{ scaleX: phase === 'done' ? 1 : 0.84 }}
              transition={
                phase === 'done'
                  ? { duration: 0.22, ease: EASE_OUT_EXPO }
                  : { duration: 1.9, ease: EASE_OUT_EXPO }
              }
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slow-network fallback: the branded overlay. */}
      <AnimatePresence>
        {loading && (
          <motion.div
            className="route-loader"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
          >
            <motion.div
              className="route-loader-card"
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            >
              <span className="route-loader-orbit route-loader-orbit-outer" aria-hidden="true" />
              <span className="route-loader-orbit route-loader-orbit-inner" aria-hidden="true" />
              <span className="route-loader-mark"><BrandMark priority /></span>
              <span className="route-loader-brand">فاحص</span>
              <span className="route-loader-message">جارٍ تحميل الصفحة</span>
              <span className="route-loader-progress" aria-hidden="true"><span /></span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
