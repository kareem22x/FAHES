import type { NextRequest } from 'next/server'
import { handleInspectorIntake } from '@/lib/inspector-intake'

/**
 * Public inspector application endpoint.
 *
 * Anyone can apply from `/become-inspector` with an email address and a mobile
 * number — no account is needed. All behaviour (validation, rate limiting,
 * signed-in vs. public persistence) lives in `handleInspectorIntake`; this file
 * declares only the endpoint and its own rate-limit bucket.
 */
export async function POST(request: NextRequest) {
  return handleInspectorIntake(request, 'inspector-apply')
}
