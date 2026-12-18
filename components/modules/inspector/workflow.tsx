'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { Camera, Check, CheckCircle2, ChevronDown, Download, FileText, ImagePlus, MapPin, Play, Video } from 'lucide-react'
import { toast } from 'sonner'
import { Price } from '@/components/ui/saudi-riyal'
import {
  inspectionItemGuides,
  inspectionItemNoteLimit,
  inspectionNotesLimit,
  inspectionPhotoCategories,
  inspectionPhotoHints,
  inspectionReportPhotoCategories,
  inspectionResultOptions,
  inspectionSections,
  joinReportNotes,
  splitReportNotes,
  type InspectionResult,
} from '@/lib/inspection-report'
import type { InspectionStatus } from '@/lib/inspection-store'
import type { InspectionReportMedia } from '@/types/inspection-report'

const workflowSteps = [
  { label: 'تم قبول الطلب', status: 'assigned' },
  { label: 'في الطريق', status: 'on_the_way' },
  { label: 'وصلت للموقع', status: 'arrived' },
  { label: 'بدأ الفحص', status: 'inspecting' },
  { label: 'اكتمل الفحص', status: 'completed' },
  { label: 'تم إرسال التقرير', status: 'completed' },
] as const

type ReportResponse = {
  checklist: Record<string, InspectionResult>
  notes: string
  submittedAt: string | null
  media: InspectionReportMedia[]
}

type LocalDraft = {
  results: Record<string, InspectionResult>
  itemNotes: Record<string, string>
  notes: string
  savedAt: number
}

/* A copy on this device, because the yard where the car stands often has no signal.
   It is removed as soon as the server has the same data. */
const draftKey = (inspectionId: string) => `fahes:inspection-draft:${inspectionId}`

const validKeys = new Set<string>(inspectionSections.flatMap((section) => section.items.map((item) => `${section.id}:${item.id}`)))

/** Storage can be edited or out of date, so every value is checked before it is used. */
function readLocalDraft(inspectionId: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(draftKey(inspectionId))
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<Record<keyof LocalDraft, unknown>>
    const pairs = (value: unknown) => Object.entries(value && typeof value === 'object' ? value : {})
      .filter((pair): pair is [string, string] => validKeys.has(pair[0]) && typeof pair[1] === 'string')
    const results = Object.fromEntries(pairs(data.results)
      .filter(([, value]) => (inspectionResultOptions as readonly string[]).includes(value))) as Record<string, InspectionResult>
    const itemNotes = Object.fromEntries(pairs(data.itemNotes))
    return {
      results,
      itemNotes,
      notes: typeof data.notes === 'string' ? data.notes : '',
      savedAt: typeof data.savedAt === 'number' ? data.savedAt : 0,
    }
  } catch {
    return null
  }
}

function clearLocalDraft(inspectionId: string) {
  try {
    window.localStorage.removeItem(draftKey(inspectionId))
  } catch {
    // Nothing to remove when storage is blocked.
  }
}

/** Only a result other than «سليم» carries a note, so changing back to «سليم» drops it. */
const notesToSend = (results: Record<string, InspectionResult>, itemNotes: Record<string, string>, general: string) =>
  joinReportNotes(Object.fromEntries(Object.entries(itemNotes).filter(([key]) => results[key] && results[key] !== 'سليم')), general)

function PrivateInspectionImage({ url, category }: { url: string; category: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- Signed private-media URLs are short-lived.
  return <img src={url} alt={category} />
}

const nextStatus: Partial<Record<InspectionStatus, 'on_the_way' | 'arrived' | 'inspecting'>> = {
  assigned: 'on_the_way',
  on_the_way: 'arrived',
  arrived: 'inspecting',
}

const nextAction: Partial<Record<InspectionStatus, string>> = {
  assigned: 'أنا في الطريق',
  on_the_way: 'وصلت للموقع',
  arrived: 'بدء الفحص',
}

function statusStep(status: InspectionStatus) {
  if (status === 'completed') return workflowSteps.length - 1
  if (status === 'inspecting') return 3
  if (status === 'arrived') return 2
  if (status === 'on_the_way') return 1
  return 0
}

async function responseError(response: Response, fallback: string) {
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return body.error
    }
  } catch {
    return fallback
  }
  return fallback
}

export function InspectorWorkflow({
  inspection,
}: {
  inspection: {
    id: string
    status: InspectionStatus
    vehicleName: string
    services: string[]
    acceptedPrice: number | null
    address: string
  }
}) {
  const [status, setStatus] = useState(inspection.status)
  const [results, setResults] = useState<Record<string, InspectionResult>>({})
  const [notes, setNotes] = useState('')
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [localDraft, setLocalDraft] = useState<LocalDraft | null>(null)
  const [uploadStep, setUploadStep] = useState('')
  const checklistRef = useRef<HTMLDivElement>(null)
  const [category, setCategory] = useState<string>(inspectionPhotoCategories[0])
  const [media, setMedia] = useState<InspectionReportMedia[]>([])
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const [expandedSection, setExpandedSection] = useState<string | null>(inspectionSections[0].id)
  const [mediaGridRef] = useAutoAnimate<HTMLDivElement>({ duration: 220, easing: 'ease-out' })
  const completedItems = Object.keys(results).length
  const totalItems = inspectionSections.reduce((total, section) => total + section.items.length, 0)
  const progress = Math.round((completedItems / totalItems) * 100)
  const editable = status === 'inspecting'
  const reportNotes = notesToSend(results, itemNotes, notes)
  const notesTooLong = reportNotes.length > inspectionNotesLimit
  const step = statusStep(status)

  useEffect(() => {
    let active = true
    fetch(`/api/inspections/${encodeURIComponent(inspection.id)}/report`, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response, 'تعذر تحميل مسودة التقرير.'))
        return response.json() as Promise<ReportResponse>
      })
      .then((report) => {
        if (!active) return
        const saved = splitReportNotes(report.notes)
        setResults(report.checklist)
        setItemNotes(saved.itemNotes)
        setNotes(saved.general)
        setMedia(report.media)
        setLoaded(true)
        const local = readLocalDraft(inspection.id)
        if (!local) return
        const same = JSON.stringify(Object.entries(local.results).sort()) === JSON.stringify(Object.entries(report.checklist).sort()) &&
          notesToSend(local.results, local.itemNotes, local.notes) === report.notes
        if (same || report.submittedAt) clearLocalDraft(inspection.id)
        else setLocalDraft(local)
      })
      .catch((cause: unknown) => {
        if (!active) return
        // Stays locked: saving now would replace the stored draft with an empty one.
        setError(`${cause instanceof Error ? cause.message : 'تعذر تحميل مسودة التقرير.'} حدّث الصفحة قبل ما تكمل.`)
      })
    return () => { active = false }
  }, [inspection.id])

  useEffect(() => {
    if (!dirty) return
    try {
      window.localStorage.setItem(draftKey(inspection.id), JSON.stringify({ results, itemNotes, notes, savedAt: Date.now() }))
    } catch {
      // Storage full or blocked: the warning below still protects the page.
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, inspection.id, itemNotes, notes, results])

  function record(key: string, result: InspectionResult) {
    setResults((current) => ({ ...current, [key]: result }))
    setDirty(true)
  }

  /** Fills only what is still empty, so a recorded finding is never overwritten. */
  function markRestSound(section: typeof inspectionSections[number]) {
    setResults((current) => {
      const next = { ...current }
      for (const item of section.items) next[`${section.id}:${item.id}`] ??= 'سليم'
      return next
    })
    setDirty(true)
  }

  function openNextMissing() {
    const section = inspectionSections.find(({ id, items }) => items.some((item) => !results[`${id}:${item.id}`]))
    if (!section) return
    setExpandedSection(section.id)
    window.setTimeout(() => checklistRef.current?.querySelector(`[data-section="${section.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
  }

  function restoreLocalDraft(draft: LocalDraft) {
    setResults(draft.results)
    setItemNotes(draft.itemNotes)
    setNotes(draft.notes)
    setDirty(true)
    setLocalDraft(null)
  }

  const photoCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of media) counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
    return counts
  }, [media])
  const withoutPhotos = inspectionReportPhotoCategories.filter((name) => !photoCounts.get(name))

  const missingItems = useMemo(() => totalItems - completedItems, [completedItems, totalItems])

  async function advanceWorkflow() {
    const next = nextStatus[status]
    if (!next || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/inspections/${encodeURIComponent(inspection.id)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      })
      if (!response.ok) throw new Error(await responseError(response, 'تعذر تحديث حالة الزيارة.'))
      setStatus(next)
      toast.success('تم حفظ حالة الزيارة.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحديث حالة الزيارة.')
    } finally {
      setBusy(false)
    }
  }

  async function saveReport(submit: boolean) {
    if (!editable || busy || !loaded || notesTooLong) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/inspections/${encodeURIComponent(inspection.id)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checklist: results, notes: reportNotes, submit }),
      })
      if (!response.ok) throw new Error(await responseError(response, 'تعذر حفظ التقرير.'))
      setDirty(false)
      setLocalDraft(null)
      clearLocalDraft(inspection.id)
      if (submit) setStatus('completed')
      toast.success(submit ? 'تم إرسال التقرير للعميل، وجهّزنا نسخة PDF كاملة.' : 'تم حفظ مسودة التقرير.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ التقرير.')
    } finally {
      setBusy(false)
    }
  }

  async function uploadFiles(files: FileList | null) {
    if (!files || busy || status === 'completed' || status === 'cancelled') return
    setBusy(true)
    setError('')
    try {
      const queue = Array.from(files)
      const failed: string[] = []
      for (const [index, file] of queue.entries()) {
        setUploadStep(`جارٍ رفع ${index + 1} من ${queue.length}`)
        const form = new FormData()
        form.set('file', file)
        form.set('category', category)
        const response = await fetch(`/api/inspections/${encodeURIComponent(inspection.id)}/media`, {
          method: 'POST',
          body: form,
        })
        if (!response.ok) failed.push(`${file.name}: ${await responseError(response, 'تعذر الرفع.')}`)
      }
      // Runs after a partial failure too, so files that did arrive are not uploaded twice.
      const response = await fetch(`/api/inspections/${encodeURIComponent(inspection.id)}/report`, { cache: 'no-store' })
      if (!response.ok) throw new Error(await responseError(response, 'تعذر تحديث قائمة الملفات.'))
      const report = await response.json() as ReportResponse
      setMedia(report.media)
      if (failed.length > 0) setError(`ما انرفع ${failed.length} من ${queue.length}. ${failed.join(' · ')}`)
      else toast.success('تم رفع الملفات إلى التخزين الخاص للطلب.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر رفع الملف.')
    } finally {
      setUploadStep('')
      setBusy(false)
    }
  }

  async function removeMedia(mediaId: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/inspections/${encodeURIComponent(inspection.id)}/media/${encodeURIComponent(mediaId)}`, {
        method: 'DELETE',
      })
      if (!response.ok) throw new Error(await responseError(response, 'تعذر حذف الملف.'))
      setMedia((current) => current.filter((item) => item.id !== mediaId))
      toast.success('تم حذف الملف من الطلب.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حذف الملف.')
    } finally {
      setBusy(false)
    }
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(inspection.address)
      setCopied(true)
      setCopyError(false)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopyError(true)
    }
  }

  return (
    <div className="inspector-workflow">
      {error && <p role="alert" className="inspector-preview-notice is-error">{error}</p>}
      <section className="inspector-detail-card inspector-progress-card">
        <div className="inspector-detail-card-heading">
          <div><span className="inspector-section-kicker"><Check size={14} /> تنفيذ الطلب</span><h2>سير الفحص</h2></div>
          <span className="inspector-local-state">تُحفظ الحالة على الطلب</span>
        </div>
        <div className="inspector-stepper" aria-label="تقدم عملية الفحص">
          {workflowSteps.map((item, index) => (
            <div key={`${item.status}-${index}`} className={`inspector-step ${index < step ? 'is-done' : ''} ${index === step ? 'is-active' : ''}`}>
              <span className="inspector-step-marker">{index < step ? <Check size={13} /> : index + 1}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
        {nextStatus[status] && (
          <div className="inspector-workflow-actions">
            <button type="button" className="inspector-primary-link inspector-workflow-next" onClick={advanceWorkflow} disabled={busy}>
              {busy ? 'جارٍ الحفظ' : nextAction[status]} <Play size={14} />
            </button>
            <span>تُسجّل كل نقلة في سجل الطلب.</span>
          </div>
        )}
      </section>

      <section className="inspector-detail-card inspector-checklist-card">
        <div className="inspector-detail-card-heading">
          <div><span className="inspector-section-kicker"><Check size={14} /> قائمة الفحص</span><h2>فحص المركبة</h2></div>
          <span className="inspector-checklist-progress">{progress}% مكتمل</span>
        </div>
        <div className="inspector-progress-track"><span style={{ width: `${progress}%` }} /></div>
        <p className="inspector-checklist-disclaimer">سجّل الملاحظات الظاهرة فقط؛ هذه القائمة لا تُعد تشخيصًا ميكانيكيًا نهائيًا.</p>
        {!loaded && !error && <p role="status" className="inspector-local-state">جارٍ تحميل التقرير المحفوظ…</p>}
        {localDraft && (
          <div role="status" className="inspector-draft-offer">
            <p><strong>فيه نسخة على هذا الجهاز ما انحفظت في الطلب.</strong> فيها {Object.keys(localDraft.results).length} بند.</p>
            <button type="button" className="inspector-primary-link" onClick={() => restoreLocalDraft(localDraft)} disabled={!editable || busy}>استرجعها</button>
            <button type="button" className="inspector-secondary-link" onClick={() => { clearLocalDraft(inspection.id); setLocalDraft(null) }} disabled={busy}>احذفها</button>
          </div>
        )}
        {editable && loaded && missingItems > 0 && (
          <button type="button" className="inspector-secondary-link inspector-next-missing" onClick={openNextMissing}>روح للقسم الناقص · باقي {missingItems} بند</button>
        )}
        <div className="inspector-checklist-sections" ref={checklistRef}>
          {inspectionSections.map((section) => (
            <details
              key={section.id}
              data-section={section.id}
              className="inspector-checklist-section"
              open={expandedSection === section.id}
              onToggle={(event) => {
                if (event.currentTarget.open) setExpandedSection(section.id)
                else if (expandedSection === section.id) setExpandedSection(null)
              }}
            >
              <summary><span>{section.title}</span><small>{section.items.filter((item) => results[`${section.id}:${item.id}`]).length}/{section.items.length}</small><ChevronDown size={17} /></summary>
              <div className="inspector-checklist-items">
                {section.items.map((item) => {
                  const itemKey = `${section.id}:${item.id}`
                  const result = results[itemKey]
                  return (
                    <fieldset key={itemKey} className="inspector-checklist-item" disabled={!editable || busy || !loaded}>
                      <legend>{item.label}</legend>
                      {inspectionItemGuides[itemKey] && <p className="inspector-item-hint">{inspectionItemGuides[itemKey].check}</p>}
                      <div className="inspector-result-options">
                        {inspectionResultOptions.map((option) => (
                          <label key={option} className={results[itemKey] === option ? 'is-selected' : ''}>
                            <input
                              type="radio"
                              name={itemKey}
                              value={option}
                              checked={results[itemKey] === option}
                              onChange={() => record(itemKey, option)}
                            />
                            <span>{option}</span>
                          </label>
                        ))}
                      </div>
                      {result && result !== 'سليم' && (
                        <input
                          type="text"
                          className="inspector-item-note"
                          aria-label={`ملاحظة على ${item.label}`}
                          placeholder="وش شفت بالضبط؟ تظهر للعميل تحت البند"
                          maxLength={inspectionItemNoteLimit}
                          value={itemNotes[itemKey] ?? ''}
                          onChange={(event) => { setItemNotes((current) => ({ ...current, [itemKey]: event.target.value })); setDirty(true) }}
                        />
                      )}
                    </fieldset>
                  )
                })}
                {editable && section.items.some((item) => !results[`${section.id}:${item.id}`]) && (
                  <button type="button" className="inspector-secondary-link" onClick={() => markRestSound(section)} disabled={busy || !loaded}>
                    <Check size={15} /> فحصت الباقي وكله سليم
                  </button>
                )}
              </div>
            </details>
          ))}
        </div>
        <label className="inspector-notes-field">ملاحظات عامة على السيارة<textarea rows={4} maxLength={inspectionNotesLimit} value={notes} onChange={(event) => { setNotes(event.target.value); setDirty(true) }} disabled={!editable || busy || !loaded} placeholder="اكتب ملاحظات وصفية عن حالة المركبة الظاهرة" /></label>
        {notesTooLong && <p role="alert" className="inspector-preview-notice is-error">الملاحظات كلها {reportNotes.length} حرف، والحد {inspectionNotesLimit}. اختصرها عشان تنحفظ.</p>}
        {editable && loaded && withoutPhotos.length > 0 && <p className="inspector-photo-reminder">ما رفعت صور لـ: {withoutPhotos.join('، ')}. تقدر ترسل بدونها، بس الصور تخلي تقريرك أوضح للعميل.</p>}
        {editable && loaded && !localDraft && <p role="status" className="inspector-local-state">{dirty ? 'عندك تعديلات ما انحفظت في الطلب.' : 'كل التعديلات محفوظة.'}</p>}
        {editable && <div className="inspector-report-actions">
          <button type="button" className="inspector-secondary-link" onClick={() => saveReport(false)} disabled={busy || !loaded || notesTooLong}>حفظ مسودة التقرير</button>
          <button type="button" className="inspector-primary-link" onClick={() => saveReport(true)} disabled={busy || !loaded || notesTooLong || missingItems > 0}>
            إرسال التقرير للعميل · {missingItems > 0 ? `متبقي ${missingItems} بند` : 'جاهز'}
          </button>
        </div>}
      </section>

      <section className="inspector-detail-card inspector-media-card">
        <div className="inspector-detail-card-heading">
          <div><span className="inspector-section-kicker"><ImagePlus size={14} /> توثيق الفحص</span><h2>الصور والفيديو</h2></div>
          <span className="inspector-local-state">تخزين خاص بروابط مؤقتة</span>
        </div>
        <div className="inspector-shot-list" role="group" aria-label="وش تصوّر؟ اختر التصنيف">
          {inspectionPhotoCategories.map((name) => {
            const count = photoCounts.get(name) ?? 0
            return (
              <button key={name} type="button" aria-pressed={category === name} className={count > 0 ? 'has-photos' : undefined} onClick={() => setCategory(name)} disabled={busy}>
                <strong>{name}</strong>
                <span>{count > 0 ? `${count} ملف` : 'ما فيه'}</span>
                <small>{inspectionPhotoHints[name]}</small>
              </button>
            )
          })}
        </div>
        <p role="status" className="inspector-local-state">{uploadStep || `الملفات الجديدة تنحفظ تحت «${category}».`}</p>
        <div className="inspector-upload-toolbar is-actions">
          <label className="inspector-upload-button is-camera"><Camera size={16} /> صوّر الحين<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" capture="environment" disabled={busy || status === 'completed' || status === 'cancelled'} onChange={(event) => { void uploadFiles(event.target.files); event.target.value = '' }} /></label>
          <label className="inspector-upload-button"><ImagePlus size={16} /> إضافة صور<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple disabled={busy || status === 'completed' || status === 'cancelled'} onChange={(event) => { void uploadFiles(event.target.files); event.target.value = '' }} /></label>
          <label className="inspector-video-picker"><Video size={16} /> إضافة فيديو<input type="file" accept="video/mp4,video/quicktime" disabled={busy || status === 'completed' || status === 'cancelled'} onChange={(event) => { void uploadFiles(event.target.files); event.target.value = '' }} /></label>
          <label className="inspector-video-picker"><FileText size={16} /> إضافة PDF<input type="file" accept="application/pdf,.pdf" multiple disabled={busy || status === 'completed' || status === 'cancelled'} onChange={(event) => { void uploadFiles(event.target.files); event.target.value = '' }} /></label>
        </div>
        <p className="inspector-checklist-disclaimer">الصور والفيديو وملفات PDF فقط، بحد أقصى 10 ميغابايت لكل ملف. لا ترفع مستندات شخصية أو معلومات دفع.</p>
        {media.length > 0 && <div className="inspector-photo-grid" ref={mediaGridRef}>
          {media.map((item) => (
            <figure key={item.id} className="inspector-photo-item">
              {item.type === 'image'
                ? <PrivateInspectionImage url={item.url} category={item.category} />
                : item.type === 'video'
                  ? <video src={item.url} controls preload="metadata" />
                  : <a className="inspector-document-preview" href={item.url} target="_blank" rel="noreferrer"><FileText size={30} /><span>{item.fileName || 'ملف PDF'}</span></a>}
              <figcaption><span>{item.category} · {item.fileName || item.type}</span><button type="button" onClick={() => removeMedia(item.id)} disabled={busy || status === 'completed'} aria-label={`حذف ${item.fileName || item.category}`}>حذف</button></figcaption>
            </figure>
          ))}
        </div>}
        {media.length === 0 && <p className="inspector-local-state">لا توجد ملفات مرفوعة لهذا الفحص.</p>}
      </section>

      <section className="inspector-detail-card inspector-report-preview">
        <div className="inspector-detail-card-heading"><div><span className="inspector-section-kicker"><Check size={14} /> التقرير</span><h2>ملخص التقرير</h2></div><span className="inspector-feature-status">{status === 'completed' ? 'مرسل للعميل' : editable ? 'مسودة قابلة للتعديل' : 'بانتظار بدء الفحص'}</span></div>
        <div className="inspector-report-summary">
          <div><small>المركبة</small><strong>{inspection.vehicleName}</strong></div>
          <div><small>الخدمات المطلوبة</small><strong>{inspection.services.join('، ')}</strong></div>
          <div><small>بنود تم تسجيلها</small><strong>{completedItems} من {totalItems}</strong></div>
          <div><small>الملفات المحفوظة</small><strong>{media.length}</strong></div>
          {inspection.acceptedPrice !== null && <div><small>قيمة العرض المقبول</small><strong><Price amount={inspection.acceptedPrice} /></strong></div>}
        </div>
        {status === 'completed' && (
          <div className="inspector-report-sent">
            <p role="status" className="inspector-preview-notice"><CheckCircle2 size={14} />التقرير محفوظ ويمكن للعميل الاطلاع عليه من حسابه، ومتاح كمستند PDF كامل.</p>
            <a
              className="inspector-secondary-link"
              href={`/api/inspections/${encodeURIComponent(inspection.id)}/report/pdf?download=1`}
            >
              <Download size={15} /> تنزيل التقرير PDF
            </a>
          </div>
        )}
      </section>

      <div className="inspector-copy-address">
        <button type="button" className="inspector-copy-location" onClick={copyAddress}><MapPin size={15} />{copied ? 'تم نسخ العنوان' : 'نسخ عنوان السيارة'}</button>
        {copyError && <span role="alert">تعذر نسخ العنوان من المتصفح.</span>}
      </div>
    </div>
  )
}
