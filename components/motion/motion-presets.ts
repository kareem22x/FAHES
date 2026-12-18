import type { Transition, Variants } from 'motion/react'

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const

export const springSoft: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 30,
}

export const tapPress = { scale: 0.97 }

/** Public pages: the incoming page fades in while rising a few pixels. */
export const pageVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: EASE_OUT_EXPO },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
  },
}

/**
 * App-shell routes: opacity only. A transform on the wrapper would become the
 * containing block for their `position: fixed` mobile bars and sheets.
 */
export const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3, ease: EASE_OUT_EXPO } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: 'easeIn' } },
}
