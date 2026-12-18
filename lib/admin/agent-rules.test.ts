import { describe, expect, it } from 'vitest'
import {
  AGENT_SUGGESTIONS,
  answerWithRules,
  buildAgentGreeting,
  buildAgentInsights,
  detectIntent,
  normalizeArabic,
  type AgentSnapshot,
} from '@/lib/admin/agent-rules'

function snapshot(overrides: Partial<AgentSnapshot> = {}): AgentSnapshot {
  return {
    generatedAt: '2026-12-18T10:00:00.000Z',
    overview: {
      users: 120,
      customers: 100,
      inspectors: 18,
      pendingInspectors: 3,
      admins: 2,
      inspections: 40,
      openInspections: 7,
      activeInspections: 5,
      completedInspections: 26,
      cancelledInspections: 2,
      offers: 30,
      pendingOffers: 4,
      reports: 24,
      media: 90,
      flaggedInspections: 1,
    },
    support: {
      open: 3,
      inProgress: 2,
      waiting: 1,
      resolved: 10,
      closed: 5,
      unassigned: 2,
      slaBreached: 1,
      criticalOpen: 1,
      avgFirstResponseMinutes: 12,
      avgSatisfaction: 4.5,
      openByPriority: { critical: 1, high: 1, medium: 2, low: 2 },
      agents: [
        { id: 'a1', name: 'سارة', openCount: 4 },
        { id: 'a2', name: 'خالد', openCount: 1 },
      ],
      slaBreachedTickets: [
        {
          id: 't1',
          ticketNumber: 'TKT-1001',
          subject: 'طلب متأخر',
          priority: 'high',
          status: 'open',
          assignedToName: null,
          slaBreached: true,
        },
      ],
      criticalTickets: [
        {
          id: 't2',
          ticketNumber: 'TKT-1002',
          subject: 'دفع مكرر',
          priority: 'critical',
          status: 'open',
          assignedToName: 'سارة',
          slaBreached: false,
        },
      ],
    },
    applications: {
      pending: 3,
      guests: 2,
      recent: [
        { name: 'فهد العتيبي', email: 'fahad@example.com', phone: '0512345678', cities: ['الرياض'], submittedAt: '2026-12-17T10:00:00.000Z' },
      ],
    },
    analytics: {
      revenue: 12500,
      violationCount: 2,
      cityDistribution: [
        { city: 'الرياض', count: 20 },
        { city: 'جدة', count: 8 },
      ],
      topInspectors: [{ name: 'محمد', total: 12, completed: 10, rating: 4.8 }],
      last7Days: [
        { date: '2026-12-17', count: 6, completed: 4 },
        { date: '2026-12-18', count: 2, completed: 1 },
      ],
    },
    ...overrides,
  }
}

describe('normalizeArabic', () => {
  it('folds alef, ta marbuta and diacritics', () => {
    expect(normalizeArabic('الطَلَبَاتُ الأُولَى')).toBe('الطلبات الاولي')
  })
})

describe('detectIntent', () => {
  it('routes support questions, including spelling variants', () => {
    expect(detectIntent('كم تذكرة متأخرة عن الـSLA؟')).toBe('support')
    expect(detectIntent('وش وضع الدعم الفني')).toBe('support')
  })

  it('routes recruitment questions to applications', () => {
    expect(detectIntent('كم طلب تقديم بانتظار المراجعة؟')).toBe('applications')
    expect(detectIntent('طلبات التقديم الجديدة')).toBe('applications')
  })

  it('does not confuse recruitment with inspection orders', () => {
    expect(detectIntent('طلبات الفحص المفتوحة')).toBe('inspections')
    expect(detectIntent('كم طلب تقديم فاحص؟')).toBe('applications')
  })

  it('routes revenue, cities, users and workload questions', () => {
    expect(detectIntent('كم إجمالي الإيرادات؟')).toBe('revenue')
    expect(detectIntent('ما أكثر المدن طلبًا؟')).toBe('cities')
    expect(detectIntent('عدد المستخدمين')).toBe('users')
    expect(detectIntent('من الموظف الأكثر حملًا؟')).toBe('agents')
  })

  it('falls back to the summary for empty or unrecognised questions', () => {
    expect(detectIntent('')).toBe('summary')
    expect(detectIntent('مرحبا')).toBe('summary')
  })
})

describe('answerWithRules', () => {
  it('reports support counters and the breached ticket number', () => {
    const answer = answerWithRules('ما التذاكر التي تجاوزت مهلة الرد؟', snapshot())
    expect(answer.text).toContain('TKT-1001')
    expect(answer.text).toContain('2 غير مسندة')
    expect(answer.links[0]?.href).toBe('/admin/support')
    expect(answer.suggestions.length).toBeGreaterThan(0)
  })

  it('reports pending applications and guest count', () => {
    const answer = answerWithRules('كم طلب تقديم فاحص بانتظار المراجعة؟', snapshot())
    expect(answer.text).toContain('3 بانتظار المراجعة')
    expect(answer.text).toContain('2 منها بلا حساب')
    expect(answer.text).toContain('fahad@example.com')
    expect(answer.links[0]?.href).toBe('/admin/inspector-applications')
  })

  it('reports revenue with the completion rate', () => {
    const answer = answerWithRules('كم إجمالي الإيرادات؟', snapshot())
    expect(answer.text).toContain('12,500')
    expect(answer.text).toContain('65%')
  })

  it('reports city distribution and workload', () => {
    expect(answerWithRules('أكثر المدن طلبًا', snapshot()).text).toContain('الرياض (20)')
    const workload = answerWithRules('من الموظف الأكثر حملًا؟', snapshot()).text
    expect(workload).toContain('سارة (4)')
    expect(workload).toContain('خالد (1)')
  })

  it('answers the summary without inventing figures', () => {
    const answer = answerWithRules('أعطني ملخصًا لوضع المنصة اليوم', snapshot())
    expect(answer.text).toContain('120 مستخدم')
    expect(answer.text).toContain('7 مفتوحة')
    expect(answer.text).toContain('3 طلب تقديم')
  })

  it('degrades cleanly when there are no tickets or applications', () => {
    const empty = snapshot({
      applications: { pending: 0, guests: 0, recent: [] },
      support: {
        ...snapshot().support,
        slaBreached: 0,
        slaBreachedTickets: [],
        agents: [],
      },
      analytics: { ...snapshot().analytics, cityDistribution: [] },
    })
    expect(answerWithRules('تذاكر متأخرة', empty).text).toContain('لا توجد تذاكر متأخرة')
    expect(answerWithRules('طلبات تقديم', empty).text).toContain('لا توجد طلبات تقديم')
    expect(answerWithRules('المدن', empty).text).toContain('لا توجد طلبات فحص')
  })
})

describe('buildAgentInsights', () => {
  it('builds six linked cards with the live numbers', () => {
    const insights = buildAgentInsights(snapshot())
    expect(insights).toHaveLength(6)
    expect(insights[0]).toMatchObject({ value: '3', href: '/admin/inspector-applications', tone: 'warn' })
    expect(insights[2]).toMatchObject({ value: '1', tone: 'bad' })
    expect(insights[4]).toMatchObject({ value: '12,500 ريال' })
    for (const insight of insights) expect(insight.href.startsWith('/admin')).toBe(true)
  })
})

describe('buildAgentGreeting', () => {
  it('summarises the platform in one message', () => {
    const greeting = buildAgentGreeting(snapshot())
    expect(greeting).toContain('120 مستخدم')
    expect(greeting).toContain('18 فاحص')
    expect(greeting).toContain('6 تذكرة مفتوحة')
    expect(greeting).toContain('3 طلب تقديم')
  })
})

describe('AGENT_SUGGESTIONS', () => {
  it('covers the main intents', () => {
    expect(AGENT_SUGGESTIONS.length).toBeGreaterThanOrEqual(5)
    expect(AGENT_SUGGESTIONS.some((s) => s.includes('ملخص'))).toBe(true)
    expect(AGENT_SUGGESTIONS.some((s) => s.includes('تذاكر'))).toBe(true)
  })
})
