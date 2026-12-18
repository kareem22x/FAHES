// Renders the «حبر ونحاس» brand mark into the PWA / favicon icon set.
// Usage: node design-preview/gen-icons.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const tmp = path.resolve('design-preview/_icons')
mkdirSync(tmp, { recursive: true })

const mark = (size) => `
<svg viewBox="0 0 48 48" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="48" height="48" rx="13" fill="#0C1C21"/>
  <g stroke="#F8F7F2" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".5">
    <path d="M13 18.5v-4A1.5 1.5 0 0 1 14.5 13h4"/><path d="M29.5 13h4A1.5 1.5 0 0 1 35 14.5v4"/>
    <path d="M35 29.5v4a1.5 1.5 0 0 1-1.5 1.5h-4"/><path d="M18.5 35h-4A1.5 1.5 0 0 1 13 33.5v-4"/>
  </g>
  <path d="M18 24.4l4.4 4.5 8.2-9" fill="none" stroke="#D9B473" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

const targets = [
  // transparent rounded tile
  { name: 'icon-512', size: 512, pad: 0, bg: null, out: ['public/icons/icon-512.png'] },
  { name: 'icon-192', size: 192, pad: 0, bg: null, out: ['public/icons/icon-192.png'] },
  { name: 'favicon', size: 512, pad: 0, bg: null, out: ['app/icon.png'] },
  // opaque square: Apple rounds the corners itself; maskable needs a full bleed
  { name: 'apple', size: 180, pad: 0.1, bg: '#0C1C21', out: ['app/apple-icon.png'] },
  { name: 'maskable', size: 512, pad: 0.14, bg: '#0C1C21', out: ['public/icons/maskable-512.png'] },
]

for (const t of targets) {
  const inner = t.pad > 0 ? Math.round(t.size * (1 - t.pad * 2)) : t.size
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;padding:0;width:${t.size}px;height:${t.size}px;overflow:hidden;${t.bg ? `background:${t.bg};` : 'background:transparent;'}}
  body{display:grid;place-items:center}
  </style></head><body>${mark(inner)}</body></html>`
  const page = `${tmp}/${t.name}.html`
  writeFileSync(page, html)
  const png = path.resolve(tmp, `${t.name}.png`)
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--default-background-color=00000000',
    `--window-size=${t.size},${t.size}`, '--virtual-time-budget=2000',
    `--user-data-dir=${path.resolve(tmp, 'profile_' + t.name)}`,
    `--screenshot=${png}`, `file:///${path.resolve(page).replace(/\\/g, '/')}`,
  ], { stdio: 'ignore' })
  if (!existsSync(png)) { console.error('failed', t.name); process.exit(1) }
  for (const out of t.out) { copyFileSync(png, out); console.log('wrote', out) }
}
