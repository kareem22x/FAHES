#!/usr/bin/env node
/**
 * Post-export step for the Expo web build (`dist/`).
 *
 * Expo's static export ships a bare document: `<html lang="en">`, an empty
 * `<title>`, no description and no theme colour. For a published Arabic app
 * that is wrong on three counts — WCAG 3.1.1 wants the page language declared,
 * share cards need a title/description, and the browser chrome should match the
 * app background. The app fixes `dir`/`lang` at runtime in `lib/rtl.ts`
 * (`enforceRTL`), so writing them statically here only removes the pre-JS flash
 * and makes the document correct before a single byte of JS runs.
 *
 * Also injects the visit-analytics snippet. Idempotent: running it twice on the
 * same `dist/` changes nothing.
 *
 *   node scripts/inject-analytics.mjs
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const DIST = resolve(process.cwd(), 'dist');

const ANALYTICS_SRC =
  'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-analytics@latest/lib/analytics.global.js';
const ANALYTICS_TAG = `<script async src="${ANALYTICS_SRC}"></script>`;

const TITLE = 'فاحص — فحص السيارة عن بُعد في السعودية';
const DESCRIPTION =
  'احجز فحص سيارة عن بُعد: تختار الوقت، يصل الفاحص إلى موقعك، وتستلم تقريرًا مصوَّرًا لحالة السيارة قبل الشراء.';
const THEME_COLOR = '#f5f8fd';

/**
 * Head block, wrapped in a marker comment so a re-run never duplicates it.
 * The analytics tag is added on its own when the marker is already present but
 * the tag is missing (e.g. a `dist/` patched by an older version of this file).
 */
const HEAD_MARKER = '<!-- fahes:head -->';
const HEAD_BLOCK = `${HEAD_MARKER}<meta name="description" content="${DESCRIPTION}"/><meta name="theme-color" content="${THEME_COLOR}"/><meta property="og:type" content="website"/><meta property="og:title" content="${TITLE}"/><meta property="og:description" content="${DESCRIPTION}"/><meta property="og:locale" content="ar_SA"/><meta name="apple-mobile-web-app-capable" content="yes"/><meta name="apple-mobile-web-app-title" content="فاحص"/><meta name="mobile-web-app-capable" content="yes"/>${ANALYTICS_TAG}`;

async function htmlFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await htmlFiles(full)));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const files = await htmlFiles(DIST);
let changed = 0;
const problems = [];

for (const file of files) {
  const original = await readFile(file, 'utf8');
  let html = original;

  // 1. Document language + direction (mirrors lib/rtl.ts for the pre-JS paint).
  //    Rebuild the attribute list instead of pattern-replacing, so a re-run is a
  //    no-op rather than piling up `dir="rtl"` once per run.
  html = html.replace(/<html([^>]*)>/, (_match, attrs) => {
    const rest = String(attrs)
      .replace(/\s*\blang="[^"]*"/g, '')
      .replace(/\s*\bdir="[^"]*"/g, '')
      .trim();
    return `<html${rest ? ` ${rest}` : ''} lang="ar" dir="rtl">`;
  });

  // 2. Title: fill it in place, keeping helmet's `data-rh` marker.
  html = html.replace(/(<title[^>]*>)\s*(<\/title>)/, `$1${TITLE}$2`);

  // 3. Head block, just before </head>.
  if (!html.includes(HEAD_MARKER)) {
    if (html.includes('</head>')) html = html.replace('</head>', `${HEAD_BLOCK}</head>`);
    else problems.push(`${file}: no </head>`);
  } else if (!html.includes(ANALYTICS_SRC) && html.includes('</head>')) {
    html = html.replace('</head>', `${ANALYTICS_TAG}</head>`);
  }

  if (html !== original) {
    await writeFile(file, html, 'utf8');
    changed += 1;
  }
}

console.log(`document: ${changed} of ${files.length} html files updated`);
for (const p of problems) console.warn(`  ! ${p}`);
