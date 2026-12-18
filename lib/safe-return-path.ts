/**
 * Post-authentication destination sanitising.
 *
 * Lives in its own module — free of Clerk and `next/headers` imports — so it can
 * be unit-tested in the node test environment like the rest of `lib/`.
 */

export const DEFAULT_POST_AUTH_PATH = '/auth/complete'

/**
 * Returns `candidate` when it is a safe same-origin path, otherwise `fallback`.
 *
 * `//evil.com` and `/\evil.com` are **protocol-relative** URLs: browsers treat
 * them as absolute, so echoing them into `redirect()` would turn
 * `/login?next=…` into an open redirect. Backslashes are rejected too because
 * some clients normalise `\` to `/`.
 */
export function safeReturnPath(
  candidate: string | null | undefined,
  fallback: string = DEFAULT_POST_AUTH_PATH,
): string {
  // A repeated query parameter (`?redirect_url=a&redirect_url=b`) reaches a page as
  // an array whatever its declared type says.
  if (typeof candidate !== 'string' || !candidate.startsWith('/')) return fallback
  // URL parsers drop tabs and newlines, so `/<tab>/evil.com` becomes `//evil.com`.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(candidate)) return fallback
  if (candidate.startsWith('//')) return fallback
  if (candidate.includes('\\')) return fallback
  return candidate
}

export const BOOKING_PATH = '/requests/new'

/** Query keys the booking page understands. Anything else is dropped. */
const BOOKING_QUERY_KEYS = ['service', 'city'] as const

/** `/requests/new` plus only the known, slug-shaped prefill parameters. */
export function bookingPath(params: URLSearchParams): string {
  const kept = new URLSearchParams()
  for (const key of BOOKING_QUERY_KEYS) {
    const value = params.get(key)
    if (value && /^[a-z-]{1,40}$/.test(value)) kept.set(key, value)
  }
  const query = kept.toString()
  return query ? `${BOOKING_PATH}?${query}` : BOOKING_PATH
}

/**
 * The booking URL when `candidate` points at the booking page, otherwise `null`.
 *
 * Sign-in always lands on `/auth/complete`, which picks a dashboard by role. The
 * one exception is a visitor who was on the way to booking: sending them to an
 * empty dashboard loses the request they came to make. This is an allow-list of
 * one route, rebuilt from scratch, so it cannot become an open redirect.
 */
export function bookingReturnPath(candidate: string | null | undefined): string | null {
  const path = safeReturnPath(candidate, '')
  if (!path) return null
  const [pathname, query = ''] = path.split('?', 2)
  return pathname === BOOKING_PATH ? bookingPath(new URLSearchParams(query)) : null
}

/** Where Clerk should send the visitor once authentication finishes. */
export function postAuthUrl(candidate: string | null | undefined): string {
  const next = bookingReturnPath(candidate)
  return next
    ? `${DEFAULT_POST_AUTH_PATH}?next=${encodeURIComponent(next)}`
    : DEFAULT_POST_AUTH_PATH
}

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const SUPPORT_ATTACHMENT = new RegExp(`^(${UUID})/${UUID}-[\\w.\\-\\u0600-\\u06FF]+$`, 'i')

/**
 * True for exactly the object paths `POST /api/support/attachments` creates:
 * `<userId>/<uuid>-<safe name>`. No extra segments, so no `..` can climb out of
 * the folder. Pass `ownerId` to also require that it is that user's folder.
 */
export function isSupportAttachmentPath(path: string, ownerId?: string): boolean {
  const match = SUPPORT_ATTACHMENT.exec(path)
  return match !== null && (ownerId === undefined || match[1] === ownerId)
}
