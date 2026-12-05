import { CHECKLIST_ITEMS, formatSAR } from './data'
import { riyalSvgMarkup } from '@/lib/riyal-svg'
import { STATUS_META } from './state-machine'
import type { LiveRequest } from './types'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Builds a self-contained summary the customer can keep, and downloads it.
 *
 * A plain HTML file rather than a PDF: it opens on every phone without a
 * reader, carries no dependency, and the data is already in the browser. All
 * user-entered strings are escaped — the file is opened from disk, outside the
 * app's CSP, so trusting the vehicle fields here would turn a plate number into
 * an injection point.
 */
export function downloadInspectionReport(request: LiveRequest): void {
  const date = new Intl.DateTimeFormat('ar-SA', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(request.completedAt ?? request.updatedAt))

  const checklist = CHECKLIST_ITEMS.map((item) => {
    const done = request.checklist[item.key]
    return `<li class="${done ? 'done' : 'todo'}"><span>${done ? '✓' : '—'}</span>${escapeHtml(item.label)}<small>${escapeHtml(item.hint)}</small></li>`
  }).join('')

  const photos = request.photos.length
    ? request.photos
        .map(
          (photo) =>
            `<figure><img src="${photo.dataUrl}" alt="${escapeHtml(photo.label)}" /><figcaption>${escapeHtml(photo.label)}</figcaption></figure>`,
        )
        .join('')
    : '<p class="muted">لا توجد صور مرفقة في هذه النسخة التجريبية.</p>'

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ملخص الفحص ${escapeHtml(request.reference)} — فاحص</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px 20px; background: #f4f6fa; color: #0f172a; font-family: "Alexandria", "Segoe UI", Tahoma, sans-serif; line-height: 1.7; }
  main { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2eaf4; border-radius: 22px; padding: 32px; box-shadow: 0 24px 60px -32px rgba(15, 23, 42, .4); }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 1px solid #eef3f9; padding-bottom: 20px; }
  .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; }
  .mark { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: #0b5cad; color: #fff; font-size: 20px; }
  .ref { color: #65768d; font-size: 12px; }
  h1 { font-size: 24px; margin: 24px 0 4px; }
  .sub { margin: 0; color: #65768d; font-size: 13px; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 24px; }
  .card { border: 1px solid #e8eef6; border-radius: 14px; padding: 14px 16px; background: #fbfdff; }
  .card span { display: block; color: #7e8da0; font-size: 11px; }
  .card strong { display: block; margin-top: 3px; font-size: 14px; }
  h2 { font-size: 15px; margin: 28px 0 12px; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
  li { display: flex; align-items: baseline; gap: 10px; border: 1px solid #eef3f9; border-radius: 12px; padding: 10px 14px; font-size: 13px; }
  li span { font-weight: 800; }
  li small { margin-inline-start: auto; color: #93a2b5; font-size: 11px; }
  li.done { background: #f0fbf5; border-color: #cdeedd; color: #0f7a55; }
  li.todo { color: #64748b; }
  .price { display: flex; justify-content: space-between; border-top: 1px solid #eef3f9; margin-top: 24px; padding-top: 16px; font-weight: 700; }
  /* الرمز عن يسار المبلغ في كل اللغات (قاعدة البنك المركزي الأولى) — واتجاه
     الحاوية LTR يمنع محرّك الاتجاهين من قلب الترتيب داخل نصّ عربي. */
  .price-value { display: inline-flex; align-items: baseline; direction: ltr; white-space: nowrap; }
  .amount { font-variant-numeric: tabular-nums; }
  .photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  figure { margin: 0; }
  figure img { width: 100%; border-radius: 12px; aspect-ratio: 4/3; object-fit: cover; border: 1px solid #e2eaf4; }
  figcaption { margin-top: 4px; font-size: 11px; color: #65768d; text-align: center; }
  .muted { color: #93a2b5; font-size: 12px; }
  footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #eef3f9; color: #93a2b5; font-size: 11px; }
  @media (max-width: 560px) { main { padding: 22px; } .grid { grid-template-columns: 1fr; } .photos { grid-template-columns: repeat(2, 1fr); } }
  @media print { body { background: #fff; padding: 0; } main { border: 0; box-shadow: none; } }
</style>
</head>
<body>
  <main>
    <div class="head">
      <div class="brand"><span class="mark">✓</span><div>فاحص<span style="display:block;font-size:10px;color:#93a2b5;font-weight:600">تقرير فحص مركبة</span></div></div>
      <span class="ref">${escapeHtml(request.reference)}</span>
    </div>

    <h1>${escapeHtml(STATUS_META[request.status].title)}</h1>
    <p class="sub">${escapeHtml(date)} · ${escapeHtml(request.address)}</p>

    <div class="grid">
      <div class="card"><span>المركبة</span><strong>${escapeHtml(request.vehicle.make)} ${escapeHtml(request.vehicle.model)} ${escapeHtml(request.vehicle.year)}</strong></div>
      <div class="card"><span>رقم اللوحة</span><strong dir="ltr">${escapeHtml(request.vehicle.plate)}</strong></div>
      <div class="card"><span>الباقة</span><strong>${escapeHtml(request.packageName)}</strong></div>
      <div class="card"><span>الفاحص</span><strong>${escapeHtml(request.inspector?.name ?? 'لم يُعيّن بعد')}</strong></div>
      <div class="card"><span>الحالة</span><strong>${escapeHtml(STATUS_META[request.status].label)}</strong></div>
      <div class="card"><span>نوع الطلب</span><strong>${request.isDemo ? 'عرض تجريبي' : 'طلب موثّق'}</strong></div>
    </div>

    <h2>بنود الفحص</h2>
    <ul>${checklist}</ul>

    <h2>الصور المرفقة</h2>
    <div class="photos">${photos}</div>

    <div class="price"><span>المبلغ</span><span class="price-value">${riyalSvgMarkup({ size: '0.95em' })}<span class="amount">${formatSAR(request.price)}</span></span></div>
    <footer>هذا الملف ملخص للعرض التجريبي ولا يُعد تقريرًا فنيًا معتمدًا. صادر من منصة فاحص.</footer>
  </main>
</body>
</html>`

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `fahes-${request.reference}.html`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
