'use client'

import { useActionState } from 'react'
import { CheckCircle2, Loader2, Send, ShieldCheck, XCircle } from 'lucide-react'
import {
  allowedTransitions,
  transitionLabel,
  type ContractStatus,
} from '@/lib/admin/recruitment-rules'
import { setContractStatusAction, type ContractActionState } from '@/lib/admin/recruitment-actions'
import { cn } from '@/lib/utils'

const BUTTON_CLASS: Record<string, string> = {
  'draft:sent': 'admin-btn-solid',
  'sent:signed': 'admin-btn-success',
  'signed:active': 'admin-btn-solid',
  'active:terminated': 'admin-btn-danger',
  'draft:cancelled': 'admin-btn-danger',
  'sent:cancelled': 'admin-btn-danger',
  'signed:cancelled': 'admin-btn-danger',
}

function iconFor(to: ContractStatus) {
  if (to === 'sent') return <Send size={14} />
  if (to === 'signed') return <CheckCircle2 size={14} />
  if (to === 'active') return <ShieldCheck size={14} />
  return <XCircle size={14} />
}

export function ContractStatusActions({
  contractId,
  status,
  inspectorName,
}: {
  contractId: string
  status: ContractStatus
  inspectorName: string
}) {
  const [state, formAction, pending] = useActionState<ContractActionState, FormData>(
    setContractStatusAction,
    null,
  )
  const moves = allowedTransitions(status)

  if (moves.length === 0) {
    return (
      <p className="text-[13px] leading-6 text-[#5c6c71]">
        هذه الحالة نهائية — لا توجد إجراءات إضافية على العقد.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {moves.map((to) => (
          <form key={to} action={formAction} className="contents">
            <input type="hidden" name="contractId" value={contractId} />
            <input type="hidden" name="to" value={to} />
            {to === 'signed' && <input type="hidden" name="signedByName" value={inspectorName} />}
            <button
              type="submit"
              disabled={pending}
              className={cn(
                'admin-btn min-h-11 flex-1 justify-center',
                BUTTON_CLASS[`${status}:${to}`] ?? '',
              )}
            >
              {pending ? <Loader2 size={14} className="animate-spin" /> : iconFor(to)}
              {transitionLabel(status, to)}
            </button>
          </form>
        ))}
      </div>
      {state && (
        <p
          role={state.ok ? 'status' : 'alert'}
          className={cn('text-[13px] font-semibold', state.ok ? 'text-[#146b4a]' : 'text-[#a8372a]')}
        >
          {state.message}
        </p>
      )}
    </div>
  )
}
