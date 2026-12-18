'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Check, LoaderCircle } from 'lucide-react'
import { Price } from '@/components/ui/saudi-riyal'

export function CustomerOfferActions({
  inspectionId,
  offerId,
  inspectorName,
  price,
}: {
  inspectionId: string
  offerId: string
  inspectorName: string
  price: number
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // Accepting assigns the inspector and closes the other offers, and the customer
  // has no undo, so it takes a second, explicit tap.
  const [confirming, setConfirming] = useState(false)

  async function acceptOffer() {
    setSaving(true)
    setError('')
    try {
      const response = await fetch(
        `/api/inspections/${encodeURIComponent(inspectionId)}/offers/${encodeURIComponent(offerId)}`,
        { method: 'POST' },
      )
      const data = await response.json()
      if (!response.ok) {
        setError(typeof data.error === 'string' ? data.error : 'تعذر قبول العرض.')
        return
      }
      router.refresh()
    } catch {
      setError('تعذر الاتصال بالخادم. حاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`app-offer-action ${confirming ? 'is-confirming' : ''}`}>
      {confirming ? (
        <>
          <p>تختار <strong>{inspectorName}</strong> بسعر <Price amount={price} />؟ بعد التأكيد تُقفل بقية العروض.</p>
          <button type="button" onClick={acceptOffer} disabled={saving} className="btn btn-primary btn-sm">
            {saving ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
            {saving ? 'جارٍ القبول' : 'نعم، أكّد'}
          </button>
          <button type="button" onClick={() => { setConfirming(false); setError('') }} disabled={saving} className="btn btn-ghost btn-sm">تراجع</button>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="btn btn-primary btn-sm">
          <Check size={14} /> قبول العرض
        </button>
      )}
      {error && <p role="alert" className="app-offer-error">{error}</p>}
    </div>
  )
}
