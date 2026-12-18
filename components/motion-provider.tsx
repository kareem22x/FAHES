'use client'

import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * Makes every `motion` (Framer) animation run at full strength for all
 * visitors: `reducedMotion="never"` means the operating system's
 * "reduce motion" preference is ignored rather than obeyed.
 *
 * This matches the decision taken on the CSS side: the
 * `@media (prefers-reduced-motion: reduce)` block in `app/globals.css` is
 * commented out and no stylesheet re-introduces that barrier. Keep both in
 * agreement: if you restore one, restore the other, or the site will be
 * inconsistent (CSS animates while Framer stays still, or vice versa).
 *
 * Use `"user"` instead if you decide to honour the OS preference again.
 */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="never">{children}</MotionConfig>
}
