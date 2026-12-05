import { NextResponse, type NextRequest } from 'next/server'

import { APP_UPDATE_MANIFEST } from '@/lib/app-update-manifest'

/**
 * Update endpoint for the installed Android app (`expo-updates`).
 *
 * ── Why this is not EAS Update ───────────────────────────────────────────────
 *
 * EAS Update needs an Expo account and a `eas update` publish step. The project
 * already has a public Next.js deployment and no Expo credentials, so the same
 * manifest is served from here and the app points at it in `app.json`. Nothing
 * about the protocol is Expo-hosted: `expo-updates` only needs a URL that
 * answers with a manifest it understands.
 *
 * ── Why protocol version 0 ───────────────────────────────────────────────────
 *
 * `expo-updates` speaks two dialects. Version 1 is a `multipart/mixed` body that
 * streams the manifest and the assets together; version 0 is a plain JSON body
 * whose assets are separate URLs. We send `expo-protocol-version: 0` explicitly
 * and return JSON — a single small document, no multipart parser, and assets
 * served by the CDN as ordinary static files.
 *
 * ── The two headers that decide everything ───────────────────────────────────
 *
 * `expo-runtime-version` is the binary's contract: a JS bundle may only replace
 * another bundle built for the same native code. Answering 404 on a mismatch is
 * how an old APK stays on its own embedded bundle instead of downloading a
 * bundle that would crash on a native module it does not have.
 *
 * `expo-platform` keeps the endpoint honest if an iOS build is ever added: it
 * would otherwise receive an Android Hermes bundle, install it, and fail at
 * launch with no way back.
 */

export const dynamic = 'force-dynamic'

const NO_STORE = {
  'cache-control': 'no-store, no-cache, must-revalidate',
  'expo-protocol-version': '0',
} as const

function notAvailable(reason: string) {
  return NextResponse.json({ error: reason }, { status: 404, headers: NO_STORE })
}

export async function GET(request: NextRequest) {
  if (!APP_UPDATE_MANIFEST) return notAvailable('no_update_published')

  const platform = request.headers.get('expo-platform')
  if (platform && platform !== 'android') return notAvailable('platform_not_supported')

  const runtimeVersion = request.headers.get('expo-runtime-version')
  if (runtimeVersion && runtimeVersion !== APP_UPDATE_MANIFEST.runtimeVersion) {
    return notAvailable('runtime_version_mismatch')
  }

  return NextResponse.json(APP_UPDATE_MANIFEST, { headers: NO_STORE })
}

/**
 * `HEAD` is answered without a body — some HTTP stacks probe the endpoint before
 * downloading, and a 405 there reads as "server broken" in the update logs.
 */
export async function HEAD() {
  return new NextResponse(null, {
    status: APP_UPDATE_MANIFEST ? 200 : 404,
    headers: NO_STORE,
  })
}
