'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Flag } from 'lucide-react'
import { Price } from '@/components/ui/saudi-riyal'
// Relative until this is committed: the build refuses `@/` imports git does not track.
import { normalizeSearch } from '../ui/filter-list'

export type OrderRow = {
  id: string
  /** Short human-facing reference derived from the row id. */
  code: string
  href: string
  customer: string
  vehicle: string
  service: string
  city: string
  statusLabel: string
  tone: 'good' | 'warn' | 'bad' | 'neutral'
  flagged: boolean
  amount: number | null
}

/**
 * «آخر الطلبات» — the table plus a live filter.
 *
 * A client component only for the filter box: the rows themselves are computed
 * and rendered by the server (names, prices, statuses), so nothing sensitive is
 * shipped twice and the table is complete in the server HTML before hydration.
 * Filtering reuses `normalizeSearch` so «احمد» finds «أحمد» and Arabic-Indic
 * digits match Latin ones, exactly like the stuck-list search above it.
 */
export function OrdersTable({ rows, total }: { rows: OrderRow[]; total: number }) {
  const [query, setQuery] = useState('')
  const needle = normalizeSearch(query)
  const words = needle.split(' ').filter(Boolean)
  const visible = words.length === 0
    ? rows
    : rows.filter((row) => {
        const haystack = normalizeSearch(
          `${row.code} ${row.customer} ${row.vehicle} ${row.service} ${row.city} ${row.statusLabel}`,
        )
        return words.every((word) => haystack.includes(word))
      })

  return (
    <>
      <div className="ov-panel-head">
        <h3>آخر الطلبات</h3>
        <div className="ov-panel-tools">
          <input
            type="search"
            className="ov-filter-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="تصفية الطلبات…"
            aria-label="تصفية آخر الطلبات"
          />
          <Link href="/admin/inspections" className="admin-section-count">
            {`عرض الكل (${total})`} <ArrowLeft size={12} />
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="admin-empty">
          <span>
            <Flag size={22} />
          </span>
          <h3>لا توجد طلبات فحص بعد</h3>
          <p>ستظهر الطلبات الجديدة هنا فور إنشائها.</p>
        </div>
      ) : visible.length === 0 ? (
        <p className="ov-empty-row" role="status">لا توجد طلبات تطابق البحث.</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>الطلب</th>
                <th>العميل</th>
                <th>الخدمة</th>
                <th>المدينة</th>
                <th>الحالة</th>
                <th>المبلغ</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  <td><span className="admin-cell-label">الطلب</span>
                    <Link href={row.href} className="admin-table-strong" dir="ltr">
                      {row.code}
                    </Link>
                  </td>
                  <td><span className="admin-cell-label">العميل</span>
                    <span className="admin-cell-stack">
                      <span className="admin-table-strong">{row.customer}</span>
                      <span className="admin-table-sub">{row.vehicle}</span>
                    </span>
                  </td>
                  <td><span className="admin-cell-label">الخدمة</span>{row.service}</td>
                  <td><span className="admin-cell-label">المدينة</span>{row.city}</td>
                  <td><span className="admin-cell-label">الحالة</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.flagged && (
                        <span className="admin-badge admin-badge-bad">
                          <Flag size={10} /> معلَّم
                        </span>
                      )}
                      <span className={`admin-badge admin-badge-${row.tone}`}>{row.statusLabel}</span>
                    </div>
                  </td>
                  <td><span className="admin-cell-label">المبلغ</span>
                    {row.amount === null ? (
                      <span className="admin-table-sub">—</span>
                    ) : (
                      <span className="ov-money">
                        <Price amount={row.amount} decimals={0} />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
