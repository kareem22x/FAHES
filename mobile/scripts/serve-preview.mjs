#!/usr/bin/env node
/**
 * Local simulator for the exported web build.
 *
 * Serves the exact same files that get published (`mobile/dist`) plus a
 * device-frame page at `/preview`. Nothing is rewritten on the fly — what you
 * see in the frame is byte-for-byte what the public link serves, so a bug seen
 * here is a real bug there.
 *
 * Bound to 127.0.0.1 on purpose: this is a local preview, not a public server.
 *
 *   node scripts/serve-preview.mjs [port]
 */
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';

const ROOT = resolve(process.cwd());
const DIST = join(ROOT, 'dist');
const PREVIEW = join(ROOT, 'preview');
const PORT = Number(process.argv[2] || process.env.PORT || 4000);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

async function fileAt(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? info : null;
  } catch {
    return null;
  }
}

/** Keep the resolved path inside `base` — no `..` escapes. */
function safeJoin(base, relative) {
  const target = normalize(join(base, relative));
  return target === base || target.startsWith(base + sep) ? target : null;
}

async function resolveTarget(pathname) {
  if (pathname === '/preview' || pathname === '/preview/') {
    return { file: join(PREVIEW, 'index.html') };
  }

  const relative = decodeURIComponent(pathname).replace(/^\/+/, '');
  const base = safeJoin(DIST, relative);
  if (!base) return null;

  // Exact file, then `x.html`, then `x/index.html`, then the app shell.
  for (const candidate of [base, `${base}.html`, join(base, 'index.html')]) {
    const info = await fileAt(candidate);
    if (info) return { file: candidate, size: info.size };
  }

  if (!extname(relative)) {
    const shell = join(DIST, 'index.html');
    const info = await fileAt(shell);
    if (info) return { file: shell, size: info.size, fallback: true };
  }

  return null;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const started = Date.now();

  let target;
  try {
    target = await resolveTarget(url.pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('طلب غير صالح');
    return;
  }

  if (!target) {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(
      `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>غير موجود</title>` +
        `<body style="font-family:system-ui;padding:40px"><h1>404</h1>` +
        `<p>المسار <code>${url.pathname}</code> غير موجود في التصدير.</p>` +
        `<p><a href="/preview">العودة إلى المحاكي</a></p></body></html>`
    );
    return;
  }

  const info = target.size ?? (await fileAt(target.file))?.size ?? 0;
  const type = MIME[extname(target.file).toLowerCase()] || 'application/octet-stream';

  res.writeHead(200, {
    'content-type': type,
    'content-length': info,
    'cache-control': 'no-store',
    // The exported document asks for no special headers; keep it same-origin so
    // the preview frame and the app never disagree about origins.
    'x-content-type-options': 'nosniff',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(target.file);
  stream.on('error', () => res.end());
  stream.pipe(res);
  res.on('finish', () => {
    const ms = Date.now() - started;
    const flag = target.fallback ? ' (shell)' : '';
    console.log(`${String(res.statusCode)} ${url.pathname}${flag} · ${info}B · ${ms}ms`);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`\n  محاكي فاحص يعمل الآن`);
  console.log(`  المعاينة  http://localhost:${PORT}/preview`);
  console.log(`  التطبيق   http://localhost:${PORT}/`);
  console.log(`  المصدر    ${DIST}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
