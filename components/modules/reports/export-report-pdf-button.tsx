'use client'

import { useState } from 'react'
import { Check, ClipboardList, Download, LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'

export function CopySellerQuestionsButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  async function copyQuestions() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success('تم نسخ الأسئلة.')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('تعذر النسخ. حدّد الأسئلة وانسخها يدويًا.')
    }
  }

  return (
    <button type="button" className="btn btn-primary app-copy-questions" data-html2canvas-ignore="true" onClick={() => void copyQuestions()}>
      {copied ? <Check size={16} /> : <ClipboardList size={16} />}
      {copied ? 'تم النسخ' : 'نسخ الأسئلة'}
    </button>
  )
}

function reportFileName(disposition: string | null, inspectionId: string) {
  const utf8 = disposition ? /filename\*=UTF-8''([^;]+)/i.exec(disposition) : null
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1])
    } catch {
      // Fall through to the ASCII fallback below.
    }
  }
  const code = inspectionId.replace(/-/g, '').slice(-6).toUpperCase()
  return `تقرير-فاحص-${code}.pdf`
}

/**
 * Downloads the server-generated A4 PDF document of the report. The document is
 * built by `/api/inspections/[id]/report/pdf` (pdf-lib, real Arabic text and
 * embedded photos) and cached in private storage after the inspector sends it.
 */
export default function ExportReportPdfButton({ inspectionId }: { inspectionId: string }) {
  const [exporting, setExporting] = useState(false)

  async function exportPdf() {
    if (exporting) return
    setExporting(true)
    try {
      const response = await fetch(`/api/inspections/${encodeURIComponent(inspectionId)}/report/pdf?download=1`, {
        cache: 'no-store',
      })
      if (!response.ok) {
        let message = ''
        try {
          const data = await response.json() as { error?: unknown }
          if (typeof data.error === 'string') message = data.error
        } catch {
          // Non-JSON error body: keep the generic message.
        }
        throw new Error(message || 'تعذر تجهيز التقرير بصيغة PDF')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = reportFileName(response.headers.get('Content-Disposition'), inspectionId)
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 5000)
      toast.success('تم تجهيز التقرير بصيغة PDF.')
    } catch (error) {
      console.error('Inspection report PDF download failed', error)
      const message = error instanceof Error && error.message ? error.message : ''
      toast.error(message || 'تعذر تجهيز التقرير بصيغة PDF')
    } finally {
      setExporting(false)
    }
  }

  return (
    <button type="button" className="btn btn-ghost" onClick={() => void exportPdf()} disabled={exporting} aria-busy={exporting}>
      {exporting ? <LoaderCircle className="size-4 animate-spin" /> : <Download size={16} />}
      {exporting ? 'جارٍ تجهيز PDF' : 'تنزيل PDF'}
    </button>
  )
}
