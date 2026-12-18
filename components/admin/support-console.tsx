'use client'

import { useActionState, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Clock, Download, Inbox, Loader2, Search, Star, TrendingUp, UserRound } from 'lucide-react'
import { EmptyState, GlassBadge, GlassPanel } from '@/components/admin/ui/glass'
import { bulkTicketAction, type SupportActionState } from '@/lib/support/admin-actions'
import {
  categoryLabels,
  priorityLabels,
  priorityOrder,
  statusOrder,
  ticketStatusLabels,
  ticketStatusTone,
} from '@/lib/support/labels'
import type { SupportAgent, SupportStats, SupportTicket, TicketPriority, TicketStatus } from '@/lib/support/store'

/**
 * The centralized support console (features 16–24).
 *
 * Filtering is client-side over the tickets the server already loaded: the console
 * caps at a few hundred rows, so an instant filter beats a round-trip per keystroke.
 */

/**
 * Fill colour per priority, for the distribution bar.
 *
 * Written as a static map rather than built from the value with a template
 * literal: Tailwind scans source text, so `bg-${tone}-500` produces no CSS at
 * all and the bar would render invisible.
 */
const PRIORITY_BAR: Record<TicketPriority, string> = {
  critical: 'bg-rose-500',
  high: 'bg-amber-500',
  medium: 'bg-[#a8763a]',
  low: 'bg-slate-300',
}

const PRIORITY_DOT: Record<TicketPriority, string> = {
  critical: 'bg-rose-500',
  high: 'bg-amber-500',
  medium: 'bg-[#a8763a]',
  low: 'bg-slate-300',
}

function slaState(ticket: SupportTicket, now: number) {
  if (ticket.firstResponseAt !== null || ['resolved', 'closed'].includes(ticket.status)) return null
  if (ticket.slaDueAt === null) return null
  const overdueMinutes = Math.floor((now - ticket.slaDueAt) / 60_000)
  if (overdueMinutes >= 0) return { breached: true, minutes: overdueMinutes }
  return { breached: false, minutes: Math.abs(overdueMinutes) }
}

function playUrgentAlert() {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const context = new Ctor()
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'square'
    oscillator.frequency.setValueAtTime(660, context.currentTime)
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.5)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.52)
    oscillator.onended = () => void context.close().catch(() => {})
  } catch {
    // Autoplay policy — the visual alert still shows.
  }
}

export default function SupportConsole({
  tickets,
  stats,
  agents,
}: {
  tickets: SupportTicket[]
  stats: SupportStats
  agents: SupportAgent[]
}) {
  const [state, formAction, pending] = useActionState<SupportActionState, FormData>(bulkTicketAction, {
    ok: false,
    message: '',
  })

  const [now, setNow] = useState(() => Date.now())
  const [status, setStatus] = useState<TicketStatus | 'all'>('all')
  const [priority, setPriority] = useState<TicketPriority | 'all'>('all')
  const [assignee, setAssignee] = useState<'all' | 'unassigned' | string>('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const alerted = useRef(false)
  const agentNameById = useMemo(() => new Map(agents.map((agent) => [agent.id, agent.name])), [agents])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  // Critical tickets play an urgent tone once per visit (feature 37).
  useEffect(() => {
    if (alerted.current) return
    if (stats.criticalOpen > 0) {
      alerted.current = true
      const timer = window.setTimeout(() => playUrgentAlert(), 400)
      return () => window.clearTimeout(timer)
    }
  }, [stats.criticalOpen])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return tickets.filter((ticket) => {
      if (status !== 'all' && ticket.status !== status) return false
      if (priority !== 'all' && ticket.priority !== priority) return false
      if (assignee === 'unassigned') {
        if (ticket.assignedTo !== null) return false
      } else if (assignee !== 'all' && ticket.assignedTo !== assignee) {
        return false
      }
      if (needle && !`${ticket.subject} ${ticket.ticketNumber}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [tickets, status, priority, assignee, query])

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allSelected = filtered.length > 0 && filtered.every((ticket) => selected.has(ticket.id))

  // Summed from the distribution itself, not from the status counters, so the
  // bar widths and the "N تذكرة" caption can never disagree with each other.
  const openTotal = priorityOrder.reduce((sum, value) => sum + stats.openByPriority[value], 0)

  return (
    <div className="flex flex-col gap-4">
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-[#0c1c21]">لوحة الدعم الفني</h1>
          <p className="text-[13px] text-[#5c6c71]">
            التذاكر الواردة، حالة الاستجابة، وحِمل العمل.
          </p>
        </div>
        {/* Linked from here because an agent looks for their own profile next to
            the queue they are working, not buried in platform settings. */}
        <Link
          href="/admin/support/agent-profile"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e1d7] bg-white px-3 py-2 text-[13px] font-semibold text-[#0c1c21] transition-colors hover:border-[#cfcec3] hover:bg-[#f8f7f2]"
        >
          <UserRound size={14} />
          ملفي الشخصي وحِملي
        </Link>
      </header>

      {/* ── Stat cards ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Inbox size={15} />} label="تذاكر مفتوحة" value={stats.open} tone="text-rose-600" />
        <StatCard icon={<Clock size={15} />} label="قيد المعالجة" value={stats.inProgress} tone="text-amber-600" />
        <StatCard
          icon={<TrendingUp size={15} />}
          label="متوسط أول رد"
          value={stats.avgFirstResponseMinutes === null ? '—' : `${stats.avgFirstResponseMinutes} د`}
          tone="text-[#8a5e2b]"
        />
        <StatCard
          icon={<Star size={15} />}
          label="متوسط الرضا"
          value={stats.avgSatisfaction === null ? '—' : `${stats.avgSatisfaction}/٥`}
          tone="text-emerald-600"
        />
      </div>

      {/* ── Priority distribution ─────────────────────────────────────────── */}
      <GlassPanel className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <strong className="text-[13px] text-[#0c1c21]">توزيع الأولويات — التذاكر غير المغلقة</strong>
          <span className="text-[13px] text-[#5c6c71]">{openTotal} تذكرة</span>
        </div>

        {openTotal === 0 ? (
          <p className="mt-3 text-[13px] text-[#5c6c71]">لا توجد تذاكر مفتوحة حاليًا.</p>
        ) : (
          <>
            <div
              className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[#f6efe3]"
              role="img"
              aria-label={priorityOrder
                .map((value) => `${priorityLabels[value]}: ${stats.openByPriority[value]}`)
                .join('، ')}
            >
              {priorityOrder.map((value) => {
                const count = stats.openByPriority[value]
                if (count === 0) return null
                return (
                  <span
                    key={value}
                    className={PRIORITY_BAR[value]}
                    style={{ width: `${(count / openTotal) * 100}%` }}
                  />
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {priorityOrder.map((value) => (
                <span key={value} className="inline-flex items-center gap-1.5 text-[13px] text-[#5c6c71]">
                  <span className={`size-2 rounded-full ${PRIORITY_DOT[value]}`} aria-hidden="true" />
                  {priorityLabels[value]}
                  <strong className="text-[#0c1c21]">{stats.openByPriority[value]}</strong>
                </span>
              ))}
            </div>
          </>
        )}
      </GlassPanel>

      {stats.slaBreached > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
          <AlertTriangle size={16} />
          <span>
            <strong>{stats.slaBreached}</strong> تذكرة تجاوزت اتفاقية مستوى الخدمة دون رد أول. راجع التذاكر المميّزة بالأحمر.
          </span>
        </div>
      )}

      {/* ── Filters ───────────────────────────────────────────────────────── */}
      <GlassPanel className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#5c6c71]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث بالعنوان أو رقم التذكرة…"
              className="w-full rounded-lg border border-[#e2e1d7] py-2 pr-9 pl-3 text-[13px] outline-none focus:border-[#d9b473]"
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as TicketStatus | 'all')}
            className="rounded-lg border border-[#e2e1d7] bg-white px-3 py-2 text-[13px] text-[#5c6c71] outline-none"
          >
            <option value="all">كل الحالات</option>
            {statusOrder.map((value) => (
              <option key={value} value={value}>{ticketStatusLabels[value]}</option>
            ))}
          </select>
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value as TicketPriority | 'all')}
            className="rounded-lg border border-[#e2e1d7] bg-white px-3 py-2 text-[13px] text-[#5c6c71] outline-none"
          >
            <option value="all">كل الأولويات</option>
            {priorityOrder.map((value) => (
              <option key={value} value={value}>{priorityLabels[value]}</option>
            ))}
          </select>
          <select
            value={assignee}
            onChange={(event) => setAssignee(event.target.value)}
            aria-label="تصفية حسب الموظف المسند إليه"
            className="rounded-lg border border-[#e2e1d7] bg-white px-3 py-2 text-[13px] text-[#5c6c71] outline-none"
          >
            <option value="all">كل الموظفين</option>
            <option value="unassigned">غير مسندة</option>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name} ({agent.openCount})
              </option>
            ))}
          </select>
          <a
            href="/api/admin/support/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e1d7] bg-white px-3 py-2 text-[13px] font-medium text-[#5c6c71] transition hover:bg-slate-50"
          >
            <Download size={14} />
            تصدير CSV
          </a>
        </div>
      </GlassPanel>

      {/* ── Bulk operations + table ───────────────────────────────────────── */}
      <form action={formAction}>
        <GlassPanel className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#e2e1d7] px-4 py-3">
            <span className="text-[13px] text-[#5c6c71]">
              {selected.size > 0 ? `${selected.size} محددة` : `${filtered.length} تذكرة`}
            </span>
            <div className="flex-1" />
            <select
              name="operation"
              className="rounded-lg border border-[#e2e1d7] bg-white px-2.5 py-1.5 text-[13px] text-[#5c6c71] outline-none"
              defaultValue="close"
            >
              <option value="close">إغلاق</option>
              <option value="resolve">تعليم كمحلولة</option>
              <option value="assign_me">إسناد إليّ</option>
            </select>
            <button
              type="submit"
              disabled={pending || selected.size === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0c1c21] px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-[#16333a] disabled:opacity-50"
            >
              {pending && <Loader2 size={13} className="animate-spin" />}
              تنفيذ على المحددة
            </button>
            {state.message && (
              <span className={`text-[13px] ${state.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{state.message}</span>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="p-4">
              <EmptyState>لا تذاكر مطابقة للفلاتر الحالية</EmptyState>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th className="w-8">
                      <input
                        type="checkbox"
                        aria-label="تحديد الكل"
                        checked={allSelected}
                        onChange={(event) =>
                          setSelected(event.target.checked ? new Set(filtered.map((t) => t.id)) : new Set())
                        }
                      />
                    </th>
                    <th>التذكرة</th>
                    <th>الفئة</th>
                    <th>الأولوية</th>
                    <th>الحالة</th>
                    <th>المسند إليه</th>
                    <th>SLA</th>
                    <th>إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ticket) => {
                    const sla = slaState(ticket, now)
                    const breached = sla?.breached ?? false
                    return (
                      <tr key={ticket.id} className={breached ? 'bg-rose-50/60' : undefined}>
                        <td className="admin-cell-bare">
                          <input
                            type="checkbox"
                            name="ids"
                            value={ticket.id}
                            checked={selected.has(ticket.id)}
                            onChange={() => toggle(ticket.id)}
                            aria-label={`تحديد ${ticket.ticketNumber}`}
                          />
                        </td>
                        <td><span className="admin-cell-label">التذكرة</span>
                          <span className="admin-cell-stack">
                            <Link href={`/admin/support/${ticket.id}`} className="font-medium text-[#0c1c21] hover:underline">
                              {ticket.subject}
                            </Link>
                            <span className="text-[13px] text-[#5c6c71]" dir="ltr">{ticket.ticketNumber}</span>
                          </span>
                        </td>
                        <td><span className="admin-cell-label">الفئة</span><GlassBadge tone="neutral">{categoryLabels[ticket.category]}</GlassBadge></td>
                        <td><span className="admin-cell-label">الأولوية</span>
                          <GlassBadge tone={ticket.priority === 'critical' || ticket.priority === 'high' ? 'bad' : ticket.priority === 'medium' ? 'warn' : 'neutral'}>
                            {priorityLabels[ticket.priority]}
                          </GlassBadge>
                        </td>
                        <td><span className="admin-cell-label">الحالة</span>
                          <GlassBadge tone={ticketStatusTone[ticket.status]}>{ticketStatusLabels[ticket.status]}</GlassBadge>
                        </td>
                        <td><span className="admin-cell-label">المسند إليه</span>
                          {ticket.assignedTo ? (
                            <span className="inline-flex items-center gap-1.5 text-[13px] text-[#0c1c21]">
                              <UserRound size={12} className="text-[#8a5e2b]" />
                              {agentNameById.get(ticket.assignedTo) ?? 'موظف سابق'}
                            </span>
                          ) : (
                            <span className="text-[13px] text-[#5c6c71]">غير مسندة</span>
                          )}
                        </td>
                        <td><span className="admin-cell-label">SLA</span>
                          {sla === null ? (
                            <span className="text-[13px] text-[#5c6c71]">—</span>
                          ) : breached ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-rose-600">
                              <AlertTriangle size={12} />
                              {`متأخر ${sla.minutes} د`}
                            </span>
                          ) : (
                            <span className="text-[13px] text-[#5c6c71]">{`خلال ${sla.minutes} د`}</span>
                          )}
                        </td>
                        <td><span className="admin-cell-label">إجراء</span>
                          <Link href={`/admin/support/${ticket.id}`} className="admin-btn admin-btn-sm">
                            فتح
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </GlassPanel>
      </form>

      <p className="admin-footnote">
        التذاكر تُدار من جدول <code className="admin-code">support_tickets</code> (ترحيل 05). الأولوية الحرجة ترفع تنبيهًا صوتيًا.
      </p>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode
  label: string
  value: number | string
  tone: string
}) {
  return (
    <GlassPanel className="p-4">
      <div className="flex items-center gap-2 text-[#5c6c71]">
        {icon}
        <span className="text-[13px]">{label}</span>
      </div>
      <p className={`mt-2 text-2xl font-semibold ${tone}`}>{value}</p>
    </GlassPanel>
  )
}
