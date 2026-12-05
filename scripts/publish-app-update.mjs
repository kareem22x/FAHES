#!/usr/bin/env node
/**
 * Publish an over-the-air update for the installed Android app.
 *
 *   node scripts/publish-app-update.mjs [--base https://host] [--dry-run]
 *
 * ── What this replaces ──────────────────────────────────────────────────────
 *
 * Until now every change to the app meant rebuilding an APK, copying it to the
 * phone and reinstalling. With `expo-updates` the *JavaScript* is replaceable:
 * the binary stays installed, and on the next launch it asks this endpoint for a
 * newer bundle. Native changes (a new native module, a permission, an SDK bump)
 * still need a real APK — the runtime version is what draws that line.
 *
 * ── The pipeline ────────────────────────────────────────────────────────────
 *
 *   1. export the Android bundle and its assets (`expo export`)
 *   2. hash every file (SHA-256, base64) — the client verifies downloads by it
 *   3. copy them under `public/updates/<runtimeVersion>/` so the CDN serves them
 *   4. rewrite `lib/app-update-manifest.ts` with the new manifest
 *
 * Step 4 is why the manifest is a module and not a JSON file: the route handler
 * then ships the manifest inside its own bundle and never reads the filesystem
 * at request time.
 *
 * Nothing is deployed here — commit and push, and Vercel publishes it.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const MOBILE = join(ROOT, 'mobile')
const EXPORT_DIR = join(MOBILE, 'dist-update')
const PUBLIC_UPDATES = join(ROOT, 'public', 'updates')
const MANIFEST_TS = join(ROOT, 'lib', 'app-update-manifest.ts')

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const baseFlag = args.indexOf('--base')
const BASE = (
  baseFlag >= 0 ? args[baseFlag + 1] : process.env.FAHES_UPDATE_BASE || 'https://fahes-gray.vercel.app'
).replace(/\/+$/, '')

const CONTENT_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  json: 'application/json',
  mp4: 'video/mp4',
  hbc: 'application/javascript',
  js: 'application/javascript',
  bundle: 'application/javascript',
}

const sha256 = async (path) =>
  createHash('sha256').update(await readFile(path)).digest('base64')

/**
 * Filename-safe prefix of a base64 hash.
 *
 * 🩸 The first version sliced the raw base64 and produced
 * `bundle-MVnRc2H/rRUBj02M.hbc` — base64's alphabet includes `/`, so the
 * "filename" was really a path, and the asset URL 404'd. Stripping everything
 * outside `[A-Za-z0-9]` keeps the name unique enough for a cache key while
 * staying a single path segment. The manifest's `hash` field still carries the
 * full base64 value, which is what the client verifies.
 */
const shortHash = (hash, length) => hash.replace(/[^A-Za-z0-9]/g, '').slice(0, length)

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

async function main() {
  const appJson = JSON.parse(await readFile(join(MOBILE, 'app.json'), 'utf8')).expo
  const runtimeVersion = appJson.runtimeVersion
  if (typeof runtimeVersion !== 'string' || !runtimeVersion) {
    throw new Error('mobile/app.json has no `runtimeVersion` — OTA needs one to match bundles to binaries.')
  }

  console.log(`\n  runtime version : ${runtimeVersion}`)
  console.log(`  app version     : ${appJson.version}`)
  console.log(`  base url        : ${BASE}\n`)

  // 1 ── export
  await rm(EXPORT_DIR, { recursive: true, force: true })
  console.log('  exporting android bundle…')
  execFileSync(
    'npx',
    ['expo', 'export', '--platform', 'android', '--output-dir', 'dist-update', '--clear'],
    { cwd: MOBILE, stdio: 'inherit', shell: process.platform === 'win32' },
  )

  // 2 ── locate the bundle + assets from the export metadata
  const metadataPath = join(EXPORT_DIR, 'metadata.json')
  if (!existsSync(metadataPath)) throw new Error(`missing ${metadataPath} — did the export fail?`)
  const metadata = JSON.parse(await readFile(metadataPath, 'utf8'))
  const android = metadata?.fileMetadata?.android
  if (!android?.bundle) throw new Error('metadata.json has no android bundle entry')

  const bundlePath = join(EXPORT_DIR, android.bundle)
  const assets = Array.isArray(android.assets) ? android.assets : []

  // 3 ── copy into public/updates/<runtimeVersion>
  const targetDir = join(PUBLIC_UPDATES, runtimeVersion)
  const assetsDir = join(targetDir, 'assets')
  if (!dryRun) {
    await rm(targetDir, { recursive: true, force: true })
    await mkdir(assetsDir, { recursive: true })
  }

  const bundleHash = await sha256(bundlePath)
  const bundleExt = android.bundle.endsWith('.hbc') ? 'hbc' : 'bundle'
  const bundleName = `bundle-${shortHash(bundleHash, 16)}.${bundleExt}`
  const bundleSize = (await stat(bundlePath)).size
  if (!dryRun) await cp(bundlePath, join(targetDir, bundleName))

  const launchAsset = {
    hash: bundleHash,
    key: bundleHash,
    url: `${BASE}/updates/${runtimeVersion}/${bundleName}`,
    contentType: CONTENT_TYPES[bundleExt],
  }

  const assetEntries = []
  for (const asset of assets) {
    const source = join(EXPORT_DIR, asset.path)
    if (!existsSync(source)) {
      console.warn(`  ! asset missing, skipped: ${asset.path}`)
      continue
    }
    const hash = await sha256(source)
    const ext = (asset.ext || 'bin').replace(/^\./, '')
    const fileName = `${shortHash(hash, 32)}.${ext}`
    if (!dryRun) await cp(source, join(assetsDir, fileName))
    assetEntries.push({
      hash,
      key: hash,
      url: `${BASE}/updates/${runtimeVersion}/assets/${fileName}`,
      contentType: CONTENT_TYPES[ext] || 'application/octet-stream',
    })
  }

  // 4 ── rewrite the manifest module
  const manifest = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    runtimeVersion,
    launchAsset,
    assets: assetEntries,
    metadata: { appVersion: appJson.version, publishedBy: 'scripts/publish-app-update.mjs' },
  }

  const source = `/**
 * The manifest the app's update client reads at launch.
 *
 * ⚠️ **Generated file** — \`scripts/publish-app-update.mjs\` overwrites it on
 * every publish. Do not hand-edit: the hashes must match the bytes that were
 * uploaded, and a wrong hash makes \`expo-updates\` discard the download and keep
 * the embedded bundle (silently — the app simply never updates).
 *
 * Published: ${manifest.createdAt} · runtime ${runtimeVersion} · app ${appJson.version}
 */

export type AppUpdateAsset = {
  /** Base64 SHA-256 of the file. Doubles as the on-disk name and cache key. */
  hash: string
  key: string
  url: string
  contentType: string
}

export type AppUpdateManifest = {
  id: string
  createdAt: string
  /** Must equal the binary's \`runtimeVersion\`, or the client refuses it. */
  runtimeVersion: string
  launchAsset: AppUpdateAsset
  assets: AppUpdateAsset[]
  metadata: Record<string, unknown>
}

export const APP_UPDATE_MANIFEST: AppUpdateManifest | null = ${JSON.stringify(manifest, null, 2)}
`

  if (!dryRun) await writeFile(MANIFEST_TS, source, 'utf8')

  const totalAssets = assetEntries.length
  console.log(`\n  bundle   ${bundleName}  ${kb(bundleSize)}`)
  console.log(`  assets   ${totalAssets} file(s)`)
  console.log(`  manifest lib/app-update-manifest.ts`)
  console.log(`  update id ${manifest.id}`)
  if (dryRun) console.log('\n  --dry-run: nothing written.\n')
  else console.log('\n  Next: git add public/updates lib/app-update-manifest.ts && commit && push\n')
}

main().catch((error) => {
  console.error(`\n  FAILED: ${error.message}\n`)
  process.exit(1)
})
