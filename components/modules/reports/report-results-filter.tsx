'use client'

import { useState, type ReactNode } from 'react'

/** Hides sound items with CSS only, so printing and the PDF keep the whole list. */
export default function ReportResultsFilter({ total, findings, children }: { total: number; findings: number; children: ReactNode }) {
  const [show, setShow] = useState<'all' | 'findings'>('all')
  return (
    <div className="cu-results" data-show={show}>
      {findings > 0 && findings < total && (
        <div className="cu-photo-tabs" role="group" aria-label="البنود المعروضة" data-html2canvas-ignore="true">
          <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>كل البنود <span>{total}</span></button>
          <button type="button" aria-pressed={show === 'findings'} onClick={() => setShow('findings')}>غير السليم <span>{findings}</span></button>
        </div>
      )}
      {children}
    </div>
  )
}
