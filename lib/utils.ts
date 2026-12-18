import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * The project's own class-name joiner.
 *
 * The shadcn CLI rewrote this file to `export { cn } from "cn"`, which swapped
 * the implementation for a third-party package and — more importantly — dropped
 * `initialsOf`, breaking `app/dashboard/layout.tsx` and the whole typecheck. The
 * clsx + tailwind-merge pair is already a direct dependency and is what the 13
 * existing consumers were written against, so it is restored here and the new
 * `components/ui/*` primitives were repointed at it. One `cn`, one dependency,
 * one import path.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Two-letter avatar fallback that also works for Arabic names. */
export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '؟'
  return parts.slice(0, 2).map((part) => Array.from(part)[0]).join('')
}

/**
 * Public origin used for canonical links, the sitemap and social previews.
 *
 * A local `NEXT_PUBLIC_APP_URL` must not leak into a deployed build, so on Vercel
 * a loopback value is skipped in favour of the project's production domain.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim()
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  const isLoopback = (value: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(value)

  const candidates = [
    configured && !(vercelHost && isLoopback(configured)) ? configured : null,
    vercelHost ? `https://${vercelHost}` : null,
  ]
  for (const candidate of candidates) {
    if (!candidate) continue
    try {
      return new URL(candidate).origin
    } catch {
      // A malformed value must not take the whole site down; try the next one.
    }
  }
  return 'http://localhost:4001'
}
