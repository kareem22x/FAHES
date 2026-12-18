// Extracts user-facing Arabic strings (JSX text + string literals) per area so
// the English dictionary in lib/i18n/dictionary/ can be built from real usage.
// Usage: node scripts/i18n-audit.mjs [--json out.json] [--area admin|dashboard|inspector|support|public|other]
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = process.cwd()
const roots = ['app', 'components']
const AR = /[\u0600-\u06FF]/
const files = []

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.') || entry === 'design-preview') continue
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) walk(full)
    else if (/\.(tsx?|jsx?)$/.test(entry) && !/\.test\./.test(entry)) files.push(full)
  }
}

for (const r of roots) walk(join(root, r))

function areaOf(rel) {
  const p = rel.split(sep).join('/')
  if (p.startsWith('app/(admin)') || p.startsWith('components/admin')) return 'admin'
  if (p.startsWith('app/dashboard') || p.startsWith('components/modules/customer')) return 'customer'
  if (p.startsWith('app/inspector') || p.startsWith('components/modules/inspector') || p.startsWith('components/modules/booking')) return 'inspector'
  if (p.startsWith('app/support') || p.startsWith('components/support')) return 'support'
  if (p.startsWith('app/api')) return 'api'
  return 'public'
}

const byArea = {}
const seenPerFile = new Map()

for (const file of files) {
  const rel = relative(root, file)
  const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const area = areaOf(rel)
  const bag = byArea[area] ?? (byArea[area] = new Map())
  const strings = new Set()

  // 1) JSX text: > ... <  (not across braces)
  for (const m of src.matchAll(/>([^<>{}]*[\u0600-\u06FF][^<>{}]*)</g)) {
    const s = m[1].replace(/\s+/g, ' ').trim()
    if (s && AR.test(s)) strings.add(s)
  }
  // 2) Single/double quoted literals (single line)
  for (const m of src.matchAll(/(['"])((?:\\.|(?!\1)[^\\\n])*[\u0600-\u06FF](?:\\.|(?!\1)[^\\\n])*)\1/g)) {
    const s = m[2].replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim()
    if (s) strings.add(s)
  }
  // 3) Template literals
  for (const m of src.matchAll(/`([^`]*[\u0600-\u06FF][^`]*)`/g)) {
    const s = m[1].replace(/\s+/g, ' ').trim()
    if (s) strings.add(s)
  }

  for (const s of strings) {
    if (s.length > 400) continue
    // skip class lists / urls / imports
    if (/^(https?:|mailto:|tel:)/.test(s)) continue
    if (/^(flex|grid|block|inline|absolute|relative|w-|h-|text-|bg-|border-|rounded|px-|py-|mt-|mb-|ms-|me-|gap-)/.test(s)) continue
    const prev = bag.get(s) ?? { n: 0, files: [] }
    prev.n += 1
    if (prev.files.length < 4 && !prev.files.includes(rel)) prev.files.push(rel)
    bag.set(s, prev)
  }
}

const out = {}
let total = 0
for (const [area, bag] of Object.entries(byArea)) {
  const list = [...bag.entries()].map(([s, v]) => ({ s, n: v.n, files: v.files })).sort((a, b) => b.n - a.n || a.s.localeCompare(b.s, 'ar'))
  out[area] = list
  total += list.length
  console.log(`${area}: ${list.length} unique strings`)
}
console.log('TOTAL', total)

const jsonIdx = process.argv.indexOf('--json')
if (jsonIdx > -1 && process.argv[jsonIdx + 1]) {
  writeFileSync(process.argv[jsonIdx + 1], JSON.stringify(out, null, 2), 'utf8')
  console.log('wrote', process.argv[jsonIdx + 1])
}
const areaIdx = process.argv.indexOf('--area')
if (areaIdx > -1) {
  const area = process.argv[areaIdx + 1]
  for (const item of out[area] ?? []) console.log(`${String(item.n).padStart(3)} | ${item.s}`)
}
