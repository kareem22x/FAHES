import type { AdminOverview } from '@/lib/admin/store'
import type { SupportAgent, SupportStats } from '@/lib/support/store'

/**
 * Pure rules of the admin AI assistant.
 *
 * Everything here is deterministic and dependency-free (type-only imports, no
 * `server-only`) so it can be unit-tested in the node vitest environment:
 * intent detection, the Arabic rule-based answers, the insight cards and the
 * greeting. `lib/admin/agent.ts` owns the live snapshot and the optional LLM
 * call and re-exports these so callers have one entry point.
 */

export const AGENT_SUGGESTIONS = [
  'أعطني ملخصًا لوضع المنصة اليوم',
  'ما التذاكر التي تجاوزت مهلة الرد؟',
  'كم طلب تقديم فاحص بانتظار المراجعة؟',
  'كم إجمالي الإيرادات؟',
  'ما أكثر المدن طلبًا للفحص؟',
  'من الموظف الأكثر حملًا في الدعم؟',
] as const

/** Same six chips in the same order, for the English UI. */
export const AGENT_SUGGESTIONS_EN = [
  'Give me a summary of the platform today',
  'Which tickets are past the response deadline?',
  'How many inspector applications are awaiting review?',
  'What is the total revenue?',
  'Which cities request inspections the most?',
  'Which support agent carries the heaviest load?',
] as const

export type AgentLocale = 'ar' | 'en'

export function agentSuggestions(locale: AgentLocale): string[] {
  return [...(locale === 'en' ? AGENT_SUGGESTIONS_EN : AGENT_SUGGESTIONS)]
}

function pick<T>(locale: AgentLocale, ar: T, en: T): T {
  return locale === 'en' ? en : ar
}

export type AgentLink = { label: string; href: string }

export type AgentTicketSummary = {
  id: string
  ticketNumber: string
  subject: string
  priority: string
  status: string
  assignedToName: string | null
  slaBreached: boolean
}

export type AgentApplicationSummary = {
  name: string
  email: string | null
  phone: string | null
  cities: string[]
  submittedAt: string
}

export type AgentSnapshot = {
  generatedAt: string
  overview: AdminOverview
  support: SupportStats & {
    agents: SupportAgent[]
    slaBreachedTickets: AgentTicketSummary[]
    criticalTickets: AgentTicketSummary[]
  }
  applications: {
    pending: number
    guests: number
    recent: AgentApplicationSummary[]
  }
  analytics: {
    revenue: number
    violationCount: number
    cityDistribution: { city: string; count: number }[]
    topInspectors: { name: string; total: number; completed: number; rating: number | null }[]
    last7Days: { date: string; count: number; completed: number }[]
  }
}

export type AgentInsight = {
  label: string
  value: string
  hint: string
  href: string
  tone: 'neutral' | 'warn' | 'bad' | 'good'
}

export type AgentAnswer = {
  text: string
  links: AgentLink[]
  suggestions: string[]
  source: 'model' | 'rules'
}

function num(value: number): string {
  // Latin digits with a Western thousands separator: operators read figures
  // like 12,500 at a glance, and it keeps answers stable across Node ICU builds.
  return value.toLocaleString('en-US')
}

/** The cards above the chat: what an operator should look at right now. */
export function buildAgentInsights(snapshot: AgentSnapshot, locale: AgentLocale = 'ar'): AgentInsight[] {
  const { overview, support, applications, analytics } = snapshot
  return [
    {
      label: pick(locale, 'طلبات تقديم بانتظار المراجعة', 'Applications awaiting review'),
      value: num(applications.pending),
      hint: applications.guests > 0
        ? pick(locale, `${num(applications.guests)} منها بلا حساب (بريد + جوال)`, `${num(applications.guests)} without an account (email + phone)`)
        : pick(locale, 'كلها مرتبطة بحسابات', 'All linked to accounts'),
      href: '/admin/inspector-applications',
      tone: applications.pending > 0 ? 'warn' : 'good',
    },
    {
      label: pick(locale, 'تذاكر دعم مفتوحة', 'Open support tickets'),
      value: num(support.open + support.inProgress + support.waiting),
      hint: pick(locale, `${num(support.unassigned)} غير مسندة · ${num(support.criticalOpen)} حرجة`, `${num(support.unassigned)} unassigned · ${num(support.criticalOpen)} critical`),
      href: '/admin/support',
      tone: support.slaBreached > 0 ? 'bad' : support.open > 0 ? 'warn' : 'good',
    },
    {
      label: pick(locale, 'تجاوزات مهلة الرد', 'Response-time breaches'),
      value: num(support.slaBreached),
      hint: pick(locale, 'تذاكر مفتوحة بلا رد أول بعد انتهاء المهلة', 'Open tickets with no first reply past the deadline'),
      href: '/admin/support',
      tone: support.slaBreached > 0 ? 'bad' : 'good',
    },
    {
      label: pick(locale, 'طلبات فحص مفتوحة', 'Open inspection requests'),
      value: num(overview.openInspections),
      hint: pick(locale, `${num(overview.activeInspections)} قيد التنفيذ · ${num(overview.pendingOffers)} عرض بانتظار القرار`, `${num(overview.activeInspections)} in progress · ${num(overview.pendingOffers)} offers awaiting decision`),
      href: '/admin/inspections',
      tone: overview.openInspections > 0 ? 'warn' : 'neutral',
    },
    {
      label: pick(locale, 'إجمالي الإيرادات', 'Total revenue'),
      value: pick(locale, `${num(analytics.revenue)} ريال`, `${num(analytics.revenue)} SAR`),
      hint: pick(locale, `${num(overview.completedInspections)} فحص مكتمل من ${num(overview.inspections)}`, `${num(overview.completedInspections)} completed inspections of ${num(overview.inspections)}`),
      href: '/admin/analytics',
      tone: 'neutral',
    },
    {
      label: pick(locale, 'مخالفات فاحصين غير محلولة', 'Unresolved inspector violations'),
      value: num(analytics.violationCount),
      hint: pick(locale, `${num(overview.inspectors)} فاحص · ${num(overview.flaggedInspections)} فحص معلَّم للمراجعة`, `${num(overview.inspectors)} inspectors · ${num(overview.flaggedInspections)} inspections flagged for review`),
      href: '/admin/violations',
      tone: analytics.violationCount > 0 ? 'warn' : 'good',
    },
  ]
}

/** A one-paragraph greeting shown as the assistant's first message. */
export function buildAgentGreeting(snapshot: AgentSnapshot, locale: AgentLocale = 'ar'): string {
  const { overview, support, applications } = snapshot
  const openTickets = support.open + support.inProgress + support.waiting
  if (locale === 'en') {
    return [
      'Welcome to the Fahes admin assistant.',
      `Current status: ${num(overview.users)} users, ${num(overview.inspectors)} approved inspectors, ${num(overview.openInspections)} open inspection requests.`,
      `Support: ${num(openTickets)} open tickets (${num(support.slaBreached)} past the response deadline).`,
      `Recruitment: ${num(applications.pending)} applications awaiting review.`,
      'Ask me for any number, or request a summary or an action plan.',
    ].join(' ')
  }
  return [
    'أهلًا بك في المساعد الذكي لإدارة فاحص.',
    `الوضع الآن: ${num(overview.users)} مستخدم، ${num(overview.inspectors)} فاحص معتمد، ${num(overview.openInspections)} طلب فحص مفتوح.`,
    `الدعم: ${num(openTickets)} تذكرة مفتوحة (${num(support.slaBreached)} متأخرة عن مهلة الرد).`,
    `التوظيف: ${num(applications.pending)} طلب تقديم بانتظار المراجعة.`,
    'اسألني عن أي رقم أو اطلب ملخصًا أو خطة عمل.',
  ].join(' ')
}

/* ───────────────────────────── intent detection ──────────────────────────── */

export function normalizeArabic(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const INTENTS: { id: string; words: string[] }[] = [
  {
    id: 'support',
    words: ['تذكره', 'تذاكر', 'دعم', 'شكوي', 'شكاوي', 'تكت', 'ticket', 'tickets', 'sla', 'مهله', 'تصعيد'],
  },
  {
    id: 'applications',
    words: ['توظيف', 'تقديم', 'متقدم', 'متقدمين', 'انضمام', 'applications', 'applicant', 'اعتماد', 'مراجعه', 'فاحصين جدد'],
  },
  {
    id: 'inspections',
    words: ['فحص', 'فحوص', 'فحوصات', 'حجز', 'حجوزات', 'طلبات', 'عروض', 'inspections', 'orders', 'offers'],
  },
  {
    id: 'revenue',
    words: ['ايراد', 'ايرادات', 'مبيعات', 'دخل', 'دفع', 'مدفوع', 'ريال', 'مالي', 'revenue', 'money', 'payment'],
  },
  {
    id: 'cities',
    words: ['مدن', 'مدينه', 'مناطق', 'city', 'cities'],
  },
  {
    id: 'violations',
    words: ['مخالفه', 'مخالفات', 'مخالف', 'violations'],
  },
  {
    id: 'users',
    words: ['مستخدم', 'مستخدمين', 'عملاء', 'عميل', 'حسابات', 'users', 'customers'],
  },
  {
    id: 'agents',
    words: ['موظف', 'موظفين', 'فريق', 'حمل', 'workload', 'agents'],
  },
  {
    id: 'summary',
    words: ['ملخص', 'نظره', 'الوضع', 'عام', 'احصائيات', 'كيف', 'summary', 'overview', 'stats', 'اليوم'],
  },
  {
    id: 'help',
    words: ['مساعده', 'وش تسوي', 'ماذا تستطيع', 'قدرات', 'help'],
  },
]

export function detectIntent(question: string): string {
  const normalized = normalizeArabic(question)
  if (!normalized) return 'summary'
  let best = 'summary'
  let bestScore = 0
  for (const intent of INTENTS) {
    let score = 0
    for (const word of intent.words) {
      if (normalized.includes(word)) score += 1
    }
    if (score > bestScore) {
      bestScore = score
      best = intent.id
    }
  }
  // "طلبات تقديم" is recruitment, not an inspection order — the applications
  // bucket is more specific, so give it the tie.
  if (normalized.includes('تقديم') && best === 'inspections') best = 'applications'
  return bestScore === 0 ? 'summary' : best
}

/* ─────────────────────────── deterministic answers ───────────────────────── */

function supportText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const s = snapshot.support
  const openTickets = s.open + s.inProgress + s.waiting
  if (locale === 'en') {
    const lines = [
      `Support: ${num(s.open)} open, ${num(s.inProgress)} in progress, ${num(s.waiting)} waiting on the user, ${num(s.unassigned)} unassigned, ${num(s.criticalOpen)} critical.`,
      s.slaBreached > 0
        ? `⚠️ ${num(s.slaBreached)} tickets passed the first-response deadline: ${s.slaBreachedTickets
            .slice(0, 5)
            .map((t) => `${t.ticketNumber} (${t.subject})`)
            .join(', ')}.`
        : 'No tickets are past the first-response deadline.',
      s.avgFirstResponseMinutes !== null ? `Average first response: ${num(s.avgFirstResponseMinutes)} minutes.` : 'No first response has been recorded yet.',
    ]
    if (s.agents.length > 0) {
      lines.push(`Workload: ${s.agents.map((agent) => `${agent.name}: ${num(agent.openCount)}`).join(', ')}.`)
    }
    void openTickets
    return lines.join('\n')
  }
  const lines = [
    `الدعم الفني: ${num(s.open)} مفتوحة، ${num(s.inProgress)} قيد المعالجة، ${num(s.waiting)} بانتظار المستخدم، ${num(s.unassigned)} غير مسندة، ${num(s.criticalOpen)} حرجة.`,
    s.slaBreached > 0
      ? `⚠️ ${num(s.slaBreached)} تذكرة تجاوزت مهلة الرد الأول: ${s.slaBreachedTickets
          .slice(0, 5)
          .map((t) => `${t.ticketNumber} (${t.subject})`)
          .join('، ')}.`
      : 'لا توجد تذاكر متأخرة عن مهلة الرد الأول.',
    s.avgFirstResponseMinutes !== null ? `متوسط أول رد: ${num(s.avgFirstResponseMinutes)} دقيقة.` : 'لم يُسجَّل رد أول بعد.',
  ]
  if (s.agents.length > 0) {
    const load = s.agents.map((agent) => `${agent.name}: ${num(agent.openCount)}`).join('، ')
    lines.push(`توزيع الحمل: ${load}.`)
  }
  return lines.join('\n')
}

function applicationsText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const a = snapshot.applications
  if (locale === 'en') {
    if (a.pending === 0) return 'No inspector applications are awaiting review right now.'
    const lines = [
      `Inspector applications: ${num(a.pending)} awaiting review (${num(a.guests)} without an account — approved by email and activated on the first sign-in with the same verified email).`,
    ]
    if (a.recent.length > 0) {
      lines.push(
        'Latest applications: ' +
          a.recent
            .slice(0, 5)
            .map((app) => `${app.name}${app.email ? ` (${app.email})` : ''}${app.cities.length ? ` — ${app.cities.join(', ')}` : ''}`)
            .join('; ') +
          '.',
      )
    }
    lines.push(`You have ${num(snapshot.overview.inspectors)} approved inspectors and ${num(snapshot.overview.pendingInspectors)} accounts with status “Under review”.`)
    return lines.join('\n')
  }
  if (a.pending === 0) return 'لا توجد طلبات تقديم فاحص بانتظار المراجعة حاليًا.'
  const lines = [
    `طلبات تقديم الفاحصين: ${num(a.pending)} بانتظار المراجعة (${num(a.guests)} منها بلا حساب — تُعتمد على البريد وتُفعَّل عند أول دخول بنفس البريد الموثّق).`,
  ]
  if (a.recent.length > 0) {
    lines.push(
      'أحدث الطلبات: ' +
        a.recent
          .slice(0, 5)
          .map((app) => `${app.name}${app.email ? ` (${app.email})` : ''}${app.cities.length ? ` — ${app.cities.join('، ')}` : ''}`)
          .join('؛ ') +
        '.',
    )
  }
  lines.push(`لديك ${num(snapshot.overview.inspectors)} فاحص معتمد و${num(snapshot.overview.pendingInspectors)} حساب بحالة «قيد المراجعة».`)
  return lines.join('\n')
}

function inspectionsText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const o = snapshot.overview
  const week = snapshot.analytics.last7Days.reduce((sum, day) => sum + day.count, 0)
  const done = snapshot.analytics.last7Days.reduce((sum, day) => sum + day.completed, 0)
  if (locale === 'en') {
    const lines = [
      `Inspection requests: ${num(o.inspections)} total — ${num(o.openInspections)} open awaiting offers, ${num(o.activeInspections)} in progress, ${num(o.completedInspections)} completed, ${num(o.cancelledInspections)} cancelled.`,
      `Offers: ${num(o.offers)} total, of which ${num(o.pendingOffers)} are pending the customer decision.`,
      `Reports: ${num(o.reports)} submitted · ${num(o.media)} media files · ${num(o.flaggedInspections)} inspections flagged for review.`,
    ]
    if (snapshot.analytics.last7Days.length > 0) {
      lines.push(`Last 7 days: ${num(week)} new requests, of which ${num(done)} completed.`)
    }
    return lines.join('\n')
  }
  const lines = [
    `طلبات الفحص: ${num(o.inspections)} إجمالًا — ${num(o.openInspections)} مفتوحة بانتظار عرض، ${num(o.activeInspections)} قيد التنفيذ، ${num(o.completedInspections)} مكتملة، ${num(o.cancelledInspections)} ملغاة.`,
    `العروض: ${num(o.offers)} إجمالًا، منها ${num(o.pendingOffers)} عرض معلّق بانتظار قرار العميل.`,
    `التقارير: ${num(o.reports)} تقرير مرفوع · ${num(o.media)} ملف وسائط · ${num(o.flaggedInspections)} فحص معلَّم للمراجعة.`,
  ]
  if (snapshot.analytics.last7Days.length > 0) {
    lines.push(`آخر ٧ أيام: ${num(week)} طلب جديد، منها ${num(done)} مكتمل.`)
  }
  return lines.join('\n')
}

function revenueText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const o = snapshot.overview
  const rate = o.inspections > 0 ? Math.round((o.completedInspections / o.inspections) * 100) : 0
  if (locale === 'en') {
    return [
      `Total recorded revenue: ${num(snapshot.analytics.revenue)} SAR.`,
      `Inspection completion rate: ${rate}% (${num(o.completedInspections)} of ${num(o.inspections)}).`,
      `Unresolved violations: ${num(snapshot.analytics.violationCount)}.`,
    ].join('\n')
  }
  return [
    `إجمالي الإيرادات المسجّلة: ${num(snapshot.analytics.revenue)} ريال.`,
    `نسبة إكمال الفحوص: ${rate}% (${num(o.completedInspections)} من ${num(o.inspections)}).`,
    `المخالفات غير المحلولة: ${num(snapshot.analytics.violationCount)}.`,
  ].join('\n')
}

function citiesText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const cities = snapshot.analytics.cityDistribution
  if (locale === 'en') {
    if (cities.length === 0) return 'No inspection requests recorded yet to analyse city distribution.'
    return 'Cities with the most inspection requests: ' + cities.map((city) => `${city.city} (${num(city.count)})`).join(', ') + '.'
  }
  if (cities.length === 0) return 'لا توجد طلبات فحص مسجّلة بعد لتحليل توزيع المدن.'
  return (
    'أكثر المدن طلبًا للفحص: ' +
    cities.map((city) => `${city.city} (${num(city.count)})`).join('، ') +
    '.'
  )
}

function usersText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const o = snapshot.overview
  if (locale === 'en') {
    return [
      `Users: ${num(o.users)} total — ${num(o.customers)} customers, ${num(o.inspectors)} inspectors, ${num(o.admins)} admins.`,
      `Accounts with status “Under review”: ${num(o.pendingInspectors)}.`,
    ].join('\n')
  }
  return [
    `المستخدمون: ${num(o.users)} إجمالًا — ${num(o.customers)} عميل، ${num(o.inspectors)} فاحص، ${num(o.admins)} مدير.`,
    `حسابات بحالة «قيد المراجعة»: ${num(o.pendingInspectors)}.`,
  ].join('\n')
}

function agentsText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const agents = snapshot.support.agents
  if (locale === 'en') {
    if (agents.length === 0) return 'No admin accounts in the staff list.'
    const busiest = [...agents].sort((a, b) => b.openCount - a.openCount)
    return (
      'Support team load (assigned open tickets): ' +
      busiest.map((agent) => `${agent.name} (${num(agent.openCount)})`).join(', ') +
      `. Total unassigned: ${num(snapshot.support.unassigned)}.`
    )
  }
  if (agents.length === 0) return 'لا توجد حسابات إدارية في قائمة الموظفين.'
  const busiest = [...agents].sort((a, b) => b.openCount - a.openCount)
  return (
    'حمل فريق الدعم (التذاكر المفتوحة المسندة): ' +
    busiest.map((agent) => `${agent.name} (${num(agent.openCount)})`).join('، ') +
    `. إجمالي غير المسندة: ${num(snapshot.support.unassigned)}.`
  )
}

function summaryText(snapshot: AgentSnapshot, locale: AgentLocale): string {
  const o = snapshot.overview
  const openTickets = snapshot.support.open + snapshot.support.inProgress + snapshot.support.waiting
  if (locale === 'en') {
    return [
      `Platform summary: ${num(o.users)} users (${num(o.inspectors)} inspectors, ${num(o.customers)} customers).`,
      `Requests: ${num(o.openInspections)} open, ${num(o.activeInspections)} in progress, ${num(o.completedInspections)} completed, ${num(o.pendingOffers)} pending offers.`,
      `Support: ${num(openTickets)} open tickets, ${num(snapshot.support.slaBreached)} overdue, ${num(snapshot.support.unassigned)} unassigned.`,
      `Recruitment: ${num(snapshot.applications.pending)} applications awaiting review.`,
      `Revenue: ${num(snapshot.analytics.revenue)} SAR · Unresolved violations: ${num(snapshot.analytics.violationCount)}.`,
    ].join('\n')
  }
  return [
    `ملخص المنصة: ${num(o.users)} مستخدم (${num(o.inspectors)} فاحص، ${num(o.customers)} عميل).`,
    `الطلبات: ${num(o.openInspections)} مفتوحة، ${num(o.activeInspections)} قيد التنفيذ، ${num(o.completedInspections)} مكتملة، ${num(o.pendingOffers)} عرض معلّق.`,
    `الدعم: ${num(openTickets)} تذكرة مفتوحة، ${num(snapshot.support.slaBreached)} متأخرة، ${num(snapshot.support.unassigned)} غير مسندة.`,
    `التوظيف: ${num(snapshot.applications.pending)} طلب تقديم بانتظار المراجعة.`,
    `الإيرادات: ${num(snapshot.analytics.revenue)} ريال · المخالفات غير المحلولة: ${num(snapshot.analytics.violationCount)}.`,
  ].join('\n')
}

function helpText(locale: AgentLocale): string {
  if (locale === 'en') {
    return [
      'I can read the live platform data and answer about:',
      '• Support: open tickets, those past the deadline, and each agent workload.',
      '• Recruitment: inspector applications awaiting review and the latest applicants.',
      '• Requests: open, in progress, completed, and pending offers.',
      '• Revenue, city distribution, violations, and users.',
      'Write your question in Arabic or English, or pick one of the suggestions.',
    ].join('\n')
  }
  return [
    'أستطيع قراءة بيانات المنصة الحيّة والإجابة عن:',
    '• الدعم الفني: التذاكر المفتوحة، المتأخرة عن المهلة، الحمل لكل موظف.',
    '• التوظيف: طلبات تقديم الفاحصين بانتظار المراجعة وأحدث المتقدمين.',
    '• الطلبات: المفتوحة، قيد التنفيذ، المكتملة، والعروض المعلّقة.',
    '• الإيرادات، توزيع المدن، المخالفات، والمستخدمين.',
    'اكتب سؤالك بالعربي أو الإنجليزي، أو اختر أحد الاقتراحات.',
  ].join('\n')
}

export function linksForIntent(intent: string, locale: AgentLocale = 'ar'): AgentLink[] {
  const link = (ar: string, en: string, href: string): AgentLink => ({ label: pick(locale, ar, en), href })
  switch (intent) {
    case 'support':
    case 'agents':
      return [link('فتح لوحة الدعم الفني', 'Open the support console', '/admin/support')]
    case 'applications':
      return [link('فتح طلبات التقديم', 'Open applications', '/admin/inspector-applications')]
    case 'inspections':
      return [link('فتح طلبات الفحص', 'Open inspection requests', '/admin/inspections')]
    case 'revenue':
    case 'cities':
      return [link('فتح التحليلات', 'Open analytics', '/admin/analytics')]
    case 'violations':
      return [link('فتح المخالفات', 'Open violations', '/admin/violations')]
    case 'users':
      return [link('فتح المستخدمين', 'Open users', '/admin/users')]
    default:
      return [
        link('لوحة النظرة العامة', 'Overview dashboard', '/admin'),
        link('طلبات التقديم', 'Applications', '/admin/inspector-applications'),
        link('الدعم الفني', 'Support', '/admin/support'),
      ]
  }
}

/** Indices into the suggestion list that fit each intent (same order in both languages). */
function suggestionIndicesForIntent(intent: string): number[] {
  switch (intent) {
    case 'support':
      return [1]
    case 'applications':
      return [2]
    case 'revenue':
      return [3]
    case 'cities':
      return [4]
    case 'agents':
      return [5]
    default:
      return [0]
  }
}

export function suggestionsForIntent(intent: string, locale: AgentLocale = 'ar'): string[] {
  const all = agentSuggestions(locale)
  const matched = suggestionIndicesForIntent(intent).map((index) => all[index]).filter(Boolean)
  return (matched.length > 0 ? matched : all.slice(0, 3)).slice(0, 3)
}

export function answerWithRules(
  question: string,
  snapshot: AgentSnapshot,
  locale: AgentLocale = 'ar',
): { text: string; links: AgentLink[]; suggestions: string[] } {
  const intent = detectIntent(question)
  let text: string
  switch (intent) {
    case 'support':
      text = supportText(snapshot, locale)
      break
    case 'applications':
      text = applicationsText(snapshot, locale)
      break
    case 'inspections':
      text = inspectionsText(snapshot, locale)
      break
    case 'revenue':
      text = revenueText(snapshot, locale)
      break
    case 'cities':
      text = citiesText(snapshot, locale)
      break
    case 'violations':
      text = pick(
        locale,
        `المخالفات غير المحلولة: ${num(snapshot.analytics.violationCount)}. الفحوص المعلَّمة للمراجعة: ${num(snapshot.overview.flaggedInspections)}.`,
        `Unresolved violations: ${num(snapshot.analytics.violationCount)}. Inspections flagged for review: ${num(snapshot.overview.flaggedInspections)}.`,
      )
      break
    case 'users':
      text = usersText(snapshot, locale)
      break
    case 'agents':
      text = agentsText(snapshot, locale)
      break
    case 'help':
      text = helpText(locale)
      break
    default:
      text = summaryText(snapshot, locale)
  }
  return { text, links: linksForIntent(intent, locale), suggestions: suggestionsForIntent(intent, locale) }
}
