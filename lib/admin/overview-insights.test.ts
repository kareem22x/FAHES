import { describe, expect, it } from 'vitest'
import {
  dailyCounts,
  inspectionAmount,
  monthProgress,
  riyadhDayKey,
  riyadhWeekday,
  serviceSummary,
  sparklinePoints,
  topCities,
  topInspectors,
  type InsightInspection,
} from './overview-insights'

const NOW = Date.parse('2026-12-16T12:00:00+03:00') // Wednesday noon in Riyadh

function row(overrides: Partial<InsightInspection> & { id: string }): InsightInspection {
  return {
    city: 'الدمام',
    status: 'completed',
    createdAt: NOW,
    assignedInspectorId: null,
    services: ['فحص شامل'],
    offers: [],
    acceptedOfferId: null,
    paymentAmount: null,
    ...overrides,
  }
}

describe('riyadh calendar helpers', () => {
  it('rolls the day over at 21:00 UTC (midnight Riyadh)', () => {
    expect(riyadhDayKey(Date.parse('2026-12-16T20:59:00Z'))).toBe('2026-12-16')
    expect(riyadhDayKey(Date.parse('2026-12-16T21:00:00Z'))).toBe('2026-12-17')
  })

  it('reads the weekday in Riyadh, not UTC', () => {
    // 2026-12-16 is a Wednesday (3). At 22:00 UTC it is already Thursday (4) in Riyadh.
    expect(riyadhWeekday(Date.parse('2026-12-16T10:00:00Z'))).toBe(3)
    expect(riyadhWeekday(Date.parse('2026-12-16T22:00:00Z'))).toBe(4)
  })
})

describe('dailyCounts', () => {
  it('returns the requested number of days, oldest first, ending today', () => {
    const series = dailyCounts([], NOW, 7)
    expect(series).toHaveLength(7)
    expect(series[6]).toMatchObject({ key: '2026-12-16', label: 'اليوم', count: 0, isToday: true })
    expect(series[0].key).toBe('2026-12-10')
    expect(series.filter((point) => point.isToday)).toHaveLength(1)
  })

  it('buckets rows by Riyadh day and ignores rows outside the window', () => {
    const rows = [
      { createdAt: NOW },
      { createdAt: NOW - 60_000 },
      // 2026-12-15 23:30 Riyadh — yesterday, still inside the window
      { createdAt: Date.parse('2026-12-15T20:30:00Z') },
      // 2026-12-01 — outside the 7-day window
      { createdAt: Date.parse('2026-12-01T08:00:00Z') },
    ]
    const series = dailyCounts(rows, NOW, 7)
    expect(series[6].count).toBe(2)
    expect(series[5].count).toBe(1)
    expect(series.reduce((sum, point) => sum + point.count, 0)).toBe(3)
  })
})

describe('sparklinePoints', () => {
  it('returns an empty string for no data', () => {
    expect(sparklinePoints([])).toBe('')
  })

  it('draws a level midline when every value is equal', () => {
    const points = sparklinePoints([5, 5, 5], 70, 24, 2)
    const ys = points.split(' ').map((pair) => Number(pair.split(',')[1]))
    expect(ys.every((y) => y === 12)).toBe(true)
  })

  it('places the maximum at the top and the minimum at the bottom', () => {
    const points = sparklinePoints([0, 10], 70, 24, 2)
    const [first, second] = points.split(' ').map((pair) => pair.split(',').map(Number))
    expect(first[1]).toBe(22)
    expect(second[1]).toBe(2)
    expect(first[0]).toBe(2)
    expect(second[0]).toBe(68)
  })

  it('centres a single value horizontally', () => {
    expect(sparklinePoints([4], 70, 24, 2)).toBe('35.0,12.0')
  })
})

describe('topInspectors', () => {
  const names = new Map([
    ['u1', 'خالد العنزي'],
    ['u2', 'سعد المطيري'],
    ['u3', 'ماجد الدوسري'],
  ])

  it('ranks by completed jobs and scales the share to the leader', () => {
    const rows = [
      row({ id: 'a', assignedInspectorId: 'u1', city: 'الدمام' }),
      row({ id: 'b', assignedInspectorId: 'u1', city: 'الدمام' }),
      row({ id: 'c', assignedInspectorId: 'u1', city: 'الخبر' }),
      row({ id: 'd', assignedInspectorId: 'u2', city: 'الجبيل' }),
      row({ id: 'e', assignedInspectorId: 'u2', city: 'الجبيل', status: 'cancelled' }),
      row({ id: 'f', assignedInspectorId: 'u3', city: 'الظهران', status: 'assigned' }),
    ]
    const standings = topInspectors(rows, names, 4)
    expect(standings.map((item) => item.name)).toEqual(['خالد العنزي', 'سعد المطيري'])
    expect(standings[0]).toMatchObject({ completed: 3, share: 100, city: 'الدمام' })
    expect(standings[1]).toMatchObject({ completed: 1, share: 33 })
  })

  it('falls back to the offer name when the user is missing from the directory', () => {
    const rows = [
      row({
        id: 'a',
        assignedInspectorId: 'ghost',
        acceptedOfferId: 'o1',
        offers: [{ id: 'o1', inspectorId: 'ghost', inspectorName: 'فاحص متعاقد', price: 400, status: 'accepted' }],
      }),
    ]
    expect(topInspectors(rows, names, 4)[0]).toMatchObject({ name: 'فاحص متعاقد', completed: 1 })
  })

  it('respects the limit and ignores rows with no inspector', () => {
    const rows = [
      row({ id: 'a', assignedInspectorId: 'u1' }),
      row({ id: 'b', assignedInspectorId: 'u2' }),
      row({ id: 'c', assignedInspectorId: 'u3' }),
      row({ id: 'd', assignedInspectorId: null }),
    ]
    expect(topInspectors(rows, names, 2)).toHaveLength(2)
  })
})

describe('topCities', () => {
  it('orders by count and scales share to the busiest city', () => {
    const rows = [
      { city: 'الدمام' },
      { city: 'الدمام' },
      { city: 'الدمام' },
      { city: 'الخبر' },
      { city: 'الخبر' },
      { city: 'الرياض' },
      { city: '  ' },
    ]
    const cities = topCities(rows, 2)
    expect(cities).toEqual([
      { city: 'الدمام', count: 3, share: 100 },
      { city: 'الخبر', count: 2, share: 67 },
    ])
  })
})

describe('monthProgress', () => {
  it('counts only the current Riyadh month and splits outcomes', () => {
    const rows = [
      { status: 'completed', createdAt: NOW },
      { status: 'completed', createdAt: NOW },
      { status: 'open', createdAt: NOW },
      { status: 'cancelled', createdAt: NOW },
      // 2026-12-01 00:30 Riyadh → still December
      { status: 'completed', createdAt: Date.parse('2026-11-30T21:30:00Z') },
      // 2026-11-30 23:30 Riyadh → November, excluded
      { status: 'completed', createdAt: Date.parse('2026-11-30T20:30:00Z') },
    ]
    expect(monthProgress(rows, NOW)).toEqual({
      monthLabel: 'ديسمبر',
      total: 5,
      completed: 3,
      active: 1,
      cancelled: 1,
      percent: 60,
    })
  })

  it('never divides by zero on an empty month', () => {
    expect(monthProgress([], NOW)).toMatchObject({ total: 0, percent: 0 })
  })
})

describe('row formatters', () => {
  it('summarises services', () => {
    expect(serviceSummary([])).toBe('—')
    expect(serviceSummary(['فحص شامل'])).toBe('فحص شامل')
    expect(serviceSummary(['هيكل وبوية', 'ميكانيكي'])).toBe('هيكل وبوية +1')
  })

  it('prefers the accepted offer price, then the payment amount', () => {
    expect(
      inspectionAmount({
        acceptedOfferId: 'o1',
        offers: [
          { id: 'o0', inspectorId: 'u1', inspectorName: 'أ', price: 350, status: 'pending' },
          { id: 'o1', inspectorId: 'u2', inspectorName: 'ب', price: 490, status: 'accepted' },
        ],
        paymentAmount: 490,
      }),
    ).toBe(490)
    expect(inspectionAmount({ acceptedOfferId: null, offers: [], paymentAmount: 260 })).toBe(260)
    expect(inspectionAmount({ acceptedOfferId: null, offers: [], paymentAmount: null })).toBeNull()
  })
})
