'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FileText, Play, X } from 'lucide-react'
import Lightbox, { type Slide } from 'yet-another-react-lightbox'
import Video from 'yet-another-react-lightbox/plugins/video'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import type { InspectionReportMedia } from '@/types/inspection-report'

function PdfPreview({ media }: { media: InspectionReportMedia }) {
  return (
    <div className="report-media-document">
      <FileText size={34} />
      <strong>{media.fileName || 'ملف PDF'}</strong>
      <iframe src={media.url} title={media.fileName || 'معاينة ملف PDF'} sandbox="allow-same-origin" />
      <a href={media.url} target="_blank" rel="noreferrer">فتح ملف PDF في نافذة جديدة</a>
    </div>
  )
}

/** Signed links last five minutes; they are renewed a little before that. */
const LINK_AGE_MS = 4 * 60_000

const photoHash = (category: string) => `#photos-${category.replace(/\s+/g, '-')}`

export default function ReportMediaGallery({ media, inspectionId }: { media: InspectionReportMedia[]; inspectionId: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const linksFrom = useRef(0)
  const renewing = useRef(false)
  const [files, setFiles] = useState(media)
  const [category, setCategory] = useState('')
  const [activeSlideIndex, setActiveSlideIndex] = useState<number | null>(null)
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null)

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const file of files) counts.set(file.category, (counts.get(file.category) ?? 0) + 1)
    return [...counts]
  }, [files])
  const matches = (file: InspectionReportMedia) => !category || file.category === category
  const visualMedia = useMemo(
    () => files.filter((file) => file.type !== 'document' && (!category || file.category === category)),
    [category, files],
  )
  const documents = useMemo(() => files.filter((file) => file.type === 'document'), [files])
  const activeDocumentIndex = documents.findIndex((file) => file.id === activeDocumentId)
  const activeDocument = activeDocumentIndex < 0 ? null : documents[activeDocumentIndex]
  const slides = useMemo<Slide[]>(() => visualMedia.map((file) => file.type === 'video'
    ? {
      type: 'video',
      sources: [{ src: file.url, type: file.mimeType }],
      controls: true,
      playsInline: true,
      preload: 'metadata',
    }
    : { src: file.url, alt: `${file.category} — ${file.fileName || 'صورة من الفحص'}` }), [visualMedia])

  useEffect(() => {
    linksFrom.current = Date.now()
    // «الصور (3)» beside a report section points here and picks the category.
    const readHash = () => {
      const wanted = decodeURIComponent(window.location.hash)
      const match = media.find((file) => photoHash(file.category) === wanted)
      if (!match) return
      setCategory(match.category)
      document.getElementById('media')?.scrollIntoView({ block: 'start' })
      // Otherwise a second tap on the same link would change nothing.
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
    readHash()
    window.addEventListener('hashchange', readHash)
    return () => window.removeEventListener('hashchange', readHash)
  }, [media])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (activeDocument && !dialog.open) dialog.showModal()
    if (!activeDocument && dialog.open) dialog.close()
  }, [activeDocument])

  /** Fetches new links when the page has been open too long for the old ones to work. */
  async function renewLinks() {
    if (renewing.current || Date.now() - linksFrom.current < LINK_AGE_MS) return
    renewing.current = true
    try {
      const response = await fetch(`/api/inspections/${encodeURIComponent(inspectionId)}/report`, { cache: 'no-store' })
      if (!response.ok) return
      const report = await response.json() as { media?: InspectionReportMedia[] }
      if (!report.media) return
      setFiles(report.media)
      linksFrom.current = Date.now()
    } catch {
      // Offline: whatever the browser already loaded still shows.
    } finally {
      renewing.current = false
    }
  }

  async function openFile(file: InspectionReportMedia) {
    await renewLinks()
    if (file.type === 'document') setActiveDocumentId(file.id)
    else setActiveSlideIndex(visualMedia.findIndex((item) => item.id === file.id))
  }

  function moveDocument(direction: -1 | 1) {
    if (activeDocumentIndex < 0 || documents.length < 2) return
    const nextIndex = (activeDocumentIndex + direction + documents.length) % documents.length
    setActiveDocumentId(documents[nextIndex].id)
  }

  if (files.length === 0) return <p className="app-panel-note">لم يرفق الفاحص صورًا أو فيديو أو ملفات PDF لهذا التقرير.</p>

  const activeFile = activeSlideIndex === null ? null : visualMedia[activeSlideIndex]

  return (
    <>
      {categories.length > 1 && (
        <div className="cu-photo-tabs" role="group" aria-label="تصنيف الصور" data-html2canvas-ignore="true">
          <button type="button" aria-pressed={category === ''} onClick={() => setCategory('')}>الكل <span>{files.length}</span></button>
          {categories.map(([name, count]) => (
            <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name} <span>{count}</span></button>
          ))}
        </div>
      )}

      {/* Filtered photos stay in the page: printing and the PDF always include all of them. */}
      <ul className="cu-photos" data-filtered={category ? 'true' : undefined}>
        {files.map((file, index) => (
          <li key={file.id} data-off={matches(file) ? undefined : 'true'} data-pdf-keep>
            <button
              type="button"
              className="cu-photo"
              onClick={() => void openFile(file)}
              aria-label={`فتح ${file.fileName || file.category}، ${index + 1} من ${files.length}`}
            >
              {file.type === 'image'
                // eslint-disable-next-line @next/next/no-img-element -- Signed private-media URLs expire after five minutes.
                ? <img src={file.url} alt={file.category} onError={() => void renewLinks()} />
                : file.type === 'video'
                  ? <><video src={file.url} preload="metadata" aria-label={file.category} /><i aria-hidden="true"><Play size={22} /></i></>
                  : <span className="cu-photo-doc"><FileText size={28} /><strong>{file.fileName || 'ملف PDF'}</strong></span>}
              <span className="cu-photo-tag">{file.category}</span>
            </button>
          </li>
        ))}
      </ul>

      <Lightbox
        open={activeSlideIndex !== null}
        close={() => setActiveSlideIndex(null)}
        index={activeSlideIndex ?? 0}
        on={{ view: ({ index }) => setActiveSlideIndex((current) => current === null ? null : index) }}
        slides={slides}
        plugins={[Video, Zoom]}
        zoom={{ scrollToZoom: true, maxZoomPixelRatio: 2.5 }}
        render={{
          controls: () => activeFile && (
            <p className="cu-photo-caption">{activeFile.category} · {(activeSlideIndex ?? 0) + 1} من {visualMedia.length}</p>
          ),
        }}
        labels={{
          Previous: 'المرفق السابق',
          Next: 'المرفق التالي',
          Close: 'إغلاق',
          Slide: 'مرفق',
          Carousel: 'عارض المرفقات',
          Lightbox: 'معرض مرفقات تقرير الفحص',
          'Photo gallery': 'معرض صور الفحص',
          '{index} of {total}': '{index} من {total}',
        }}
        video={{ controls: true, playsInline: true, preload: 'metadata' }}
      />

      <dialog
        ref={dialogRef}
        className="report-media-dialog"
        aria-label="معاينة ملف PDF من تقرير الفحص"
        onClose={() => setActiveDocumentId(null)}
      >
        {activeDocument && (
          <div className="report-media-viewer">
            <header>
              <div><strong>{activeDocument.category}</strong><span>{activeDocument.fileName || activeDocument.mimeType}</span></div>
              <button type="button" className="report-media-close" onClick={() => setActiveDocumentId(null)} aria-label="إغلاق المعاينة"><X size={20} /></button>
            </header>
            <div className="report-media-viewer-content">
              <button type="button" onClick={() => moveDocument(-1)} disabled={documents.length < 2} aria-label="ملف PDF السابق"><ChevronRight size={22} /></button>
              <PdfPreview media={activeDocument} />
              <button type="button" onClick={() => moveDocument(1)} disabled={documents.length < 2} aria-label="ملف PDF التالي"><ChevronLeft size={22} /></button>
            </div>
            <footer>
              <span>{activeDocumentIndex + 1} من {documents.length}</span>
              <a href={activeDocument.url} target="_blank" rel="noreferrer" download={activeDocument.fileName || undefined}>تنزيل ملف PDF</a>
            </footer>
          </div>
        )}
      </dialog>
    </>
  )
}
