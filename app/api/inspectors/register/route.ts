import type { NextRequest } from 'next/server'
import { handleInspectorIntake } from '@/lib/inspector-intake'

/**
 * Second intake alias, kept for existing clients (the mobile app and any cached
 * bundle) that still post here.
 *
 * Recruitment is a single public application now — email + mobile, no account —
 * so this is behaviourally identical to `/api/inspectors/apply`. It keeps its
 * own rate-limit bucket so a burst on one endpoint cannot exhaust the other.
 */
export async function POST(request: NextRequest) {
  return handleInspectorIntake(request, 'inspector-register')
}
