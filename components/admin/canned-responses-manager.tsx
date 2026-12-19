'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { GlassBadge, GlassPanel } from '@/components/admin/ui/glass'
import {
  createCannedResponseAction,
  deleteCannedResponseAction,
  updateCannedResponseAction,
  type CannedActionState,
} from '@/lib/support/admin-actions'
import { CANNED_LIMITS } from '@/lib/support/canned-rules'
import { categoryLabels, categoryOrder } from '@/lib/support/labels'
import type { CannedResponse } from '@/lib/support/store'

/**
 * Manager for saved support replies.
 *
 * The console could already *use* canned responses but not change them, so every
 * new recurring question needed a SQL edit. This screen closes that loop:
 * create, edit in place and delete, each going through a guarded server action
 * that re-validates with the shared pure rules and writes an audit event.
 */

const CATEGORY_VALUES: (string | null)[] = [null, ...categoryOrder]

function categoryLabel(value: string | null): string | null {
  if (!value) return null
  return categoryLabels[value as keyof typeof categoryLabels] ?? value
}

export default function CannedResponsesManager({ items }: { items: CannedResponse[] }) {
  const [adding, setAdding] = useState(items.length === 0)
  const [query, setQuery] = useState('')

  const needle = query.trim().toLowerCase()
  const visible = needle
    ? items.filter((item) =>
        `${item.label} ${item.body} ${item.category ?? ''}`.toLowerCase().includes(needle),
      )
    : items

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/admin/support"
            className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-[#5c6c71] hover:text-[#0c1c21]"
          >
            <ArrowRight size={14} />
            لوحة الدعم الفني
          </Link>
          <h1 className="text-sm font-bold text-[#0c1c21]">الردود الجاهزة</h1>
          <p className="text-[13px] text-[#5c6c71]">
            قوالب ردود يرسلها فريق الدعم بضغطة واحدة من صفحة التذكرة.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="admin-btn admin-btn-solid min-h-11"
          aria-expanded={adding}
        >
          {adding ? <X size={14} /> : <Plus size={14} />}
          {adding ? 'إغلاق النموذج' : 'رد جديد'}
        </button>
      </header>

      {adding && (
        <GlassPanel className="p-4">
          <h2 className="mb-3 text-[13px] font-bold text-[#0c1c21]">إضافة رد جاهز</h2>
          <CannedForm mode="create" onDone={() => setAdding(false)} />
        </GlassPanel>
      )}

      <GlassPanel className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث في الردود الجاهزة…"
            className="admin-input min-w-[200px] flex-1"
            aria-label="ابحث في الردود الجاهزة"
          />
          <span className="text-[13px] text-[#5c6c71]">
            {visible.length} من {items.length}
          </span>
        </div>
      </GlassPanel>

      {items.length === 0 ? (
        <GlassPanel className="p-6 text-center">
          <p className="text-[13px] text-[#5c6c71]">
            لا توجد ردود جاهزة بعد. أضف أول رد من النموذج أعلاه ليظهر لفريق الدعم في صفحة التذكرة.
          </p>
        </GlassPanel>
      ) : visible.length === 0 ? (
        <GlassPanel className="p-6 text-center">
          <p className="text-[13px] text-[#5c6c71]">لا ردود مطابقة للبحث.</p>
        </GlassPanel>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((item) => (
            <li key={item.id}>
              <CannedItem item={item} />
            </li>
          ))}
        </ul>
      )}

      <p className="admin-footnote">
        تُخزَّن الردود في جدول <code className="admin-code">support_canned_responses</code>. التعديل أو
        الحذف يُسجَّل في سجل التدقيق.
      </p>
    </div>
  )
}

function CannedItem({ item }: { item: CannedResponse }) {
  const [editing, setEditing] = useState(false)
  const [deleteState, deleteAction, deleting] = useActionState<CannedActionState, FormData>(
    deleteCannedResponseAction,
    null,
  )
  const [confirming, setConfirming] = useState(false)
  const badge = categoryLabel(item.category)

  useEffect(() => {
    if (!confirming) return
    const timer = window.setTimeout(() => setConfirming(false), 5000)
    return () => window.clearTimeout(timer)
  }, [confirming])

  return (
    <GlassPanel className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[13px] text-[#0c1c21]">{item.label}</strong>
            {badge ? <GlassBadge tone="neutral">{badge}</GlassBadge> : null}
          </div>
          {!editing && (
            <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-6 text-[#3b4a4f]">
              {item.body}
            </p>
          )}
        </div>

        {!editing && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="admin-btn min-h-11"
            >
              <Pencil size={13} />
              تعديل
            </button>
            {confirming ? (
              <form action={deleteAction} className="flex items-center gap-2">
                <input type="hidden" name="id" value={item.id} />
                <button
                  type="submit"
                  disabled={deleting}
                  className="admin-btn admin-btn-danger min-h-11"
                >
                  {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  تأكيد الحذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="admin-btn min-h-11"
                >
                  إلغاء
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="admin-btn admin-btn-danger min-h-11"
              >
                <Trash2 size={13} />
                حذف
              </button>
            )}
          </div>
        )}
      </div>

      {deleteState && !deleteState.ok && (
        <p role="alert" className="mt-3 text-[13px] text-rose-600">
          {deleteState.message}
        </p>
      )}

      {editing && (
        <div className="mt-4 border-t border-[#e2e1d7] pt-4">
          <CannedForm mode="edit" item={item} onDone={() => setEditing(false)} />
        </div>
      )}
    </GlassPanel>
  )
}

function CannedForm({
  mode,
  item,
  onDone,
}: {
  mode: 'create' | 'edit'
  item?: CannedResponse
  onDone: () => void
}) {
  const action = mode === 'create' ? createCannedResponseAction : updateCannedResponseAction
  const [state, formAction, pending] = useActionState<CannedActionState, FormData>(action, null)
  const [label, setLabel] = useState(item?.label ?? '')
  const [body, setBody] = useState(item?.body ?? '')
  const [category, setCategory] = useState(item?.category ?? '')

  useEffect(() => {
    if (state?.ok) onDone()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- close only when the save succeeds
  }, [state])

  const labelTooLong = label.trim().length > CANNED_LIMITS.labelMax
  const bodyTooLong = body.trim().length > CANNED_LIMITS.bodyMax

  return (
    <form action={formAction} className="flex flex-col gap-3">
      {mode === 'edit' && item && <input type="hidden" name="id" value={item.id} />}

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,220px)]">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-[#0c1c21]">عنوان الرد</span>
          <input
            name="label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            required
            maxLength={CANNED_LIMITS.labelMax}
            placeholder="مثال: اعتذار عن تأخر الفحص"
            className="admin-input"
            aria-invalid={labelTooLong}
          />
          <span className="text-[12px] text-[#5c6c71]">{`${label.trim().length}/${CANNED_LIMITS.labelMax}`}</span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-[#0c1c21]">التصنيف (اختياري)</span>
          <select
            name="category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="admin-input"
          >
            {CATEGORY_VALUES.map((value) => (
              <option key={value ?? 'none'} value={value ?? ''}>
                {value === null ? 'بدون تصنيف' : categoryLabels[value as keyof typeof categoryLabels]}
              </option>
            ))}
            {category !== '' && !(category in categoryLabels) && (
              <option value={category}>{category}</option>
            )}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-[#0c1c21]">نص الرد</span>
        <textarea
          name="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          required
          rows={4}
          maxLength={CANNED_LIMITS.bodyMax}
          placeholder="اكتب نص الرد كما سيصل إلى العميل…"
          className="admin-input"
          aria-invalid={bodyTooLong}
        />
        <span className="text-[12px] text-[#5c6c71]">{`${body.trim().length}/${CANNED_LIMITS.bodyMax}`}</span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="admin-btn admin-btn-solid min-h-11">
          {pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {mode === 'create' ? 'إضافة الرد' : 'حفظ التعديل'}
        </button>
        <button type="button" onClick={onDone} className="admin-btn min-h-11">
          إلغاء
        </button>
        {state && !state.ok && (
          <span role="alert" className="text-[13px] text-rose-600">
            {state.message}
          </span>
        )}
      </div>
    </form>
  )
}
