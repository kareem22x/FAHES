'use client'

import { FileDown, Printer } from 'lucide-react'

export function ContractPrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="admin-btn min-h-11 no-print">
      <Printer size={15} />
      طباعة / حفظ PDF
    </button>
  )
}

/** Print trigger for the inspector workspace (uses the inspector button style). */
export function InspectorContractPrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="inspector-save-button no-print">
      <Printer size={15} />
      طباعة / حفظ PDF
    </button>
  )
}

export function ContractPdfLink({ href }: { href: string }) {
  return (
    <a href={href} className="admin-btn min-h-11 no-print" target="_blank" rel="noopener noreferrer">
      <FileDown size={15} />
      تحميل PDF
    </a>
  )
}
