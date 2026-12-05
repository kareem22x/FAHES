import { describe, expect, it } from 'vitest'

import { formatAmount, moneyText, parseAmount, RIYAL_TEXT } from '@/lib/money'

/**
 * المال — الاختبارات التي تحرس قواعد دليل البنك المركزي.
 *
 * الأرقام نفسها هي العطب الذي أُصلح: المنتج كان ينسّق المبلغ بصيغتين
 * (`ar-SA` بأرقام هندية و`ar-SA-u-nu-latn` بأرقام لاتينية) فيظهر المبلغ
 * الواحد بشكلين في شاشتين. وهذه الاختبارات تُثبّت الصيغة الواحدة.
 */

describe('formatAmount', () => {
  it('keeps whole amounts whole — a price is not an accounting column', () => {
    expect(formatAmount(150)).toBe('150')
    expect(formatAmount(0)).toBe('0')
  })

  it('groups thousands with a Latin comma, not the Arabic separator', () => {
    // `ar-SA` وحدها تعطي `١٬٥٠٠٬٠٠٠` — أرقام هندية وفاصلة عربية.
    expect(formatAmount(1500000)).toBe('1,500,000')
    expect(formatAmount(1234.5)).toBe('1,234.5')
  })

  it('shows up to two decimals and trims trailing zeros', () => {
    expect(formatAmount(89.99)).toBe('89.99')
    expect(formatAmount(89.5)).toBe('89.5')
    expect(formatAmount(89)).toBe('89')
  })

  it('honours an explicit decimals policy', () => {
    expect(formatAmount(1500, 2)).toBe('1,500.00')
    expect(formatAmount(89.99, 2)).toBe('89.99')
    expect(formatAmount(1500.6, 0)).toBe('1,501')
  })

  it('strips the bidi mark Intl puts before negative numbers', () => {
    // `ar-SA-u-nu-latn` تُصدر U+200E قبل العدد السالب. علامة غير مرئية لكنها
    // تُفسد المقارنات وتُلتصق عند النسخ.
    const negative = formatAmount(-250)
    expect(negative).toBe('-250')
    expect(negative.charCodeAt(0)).toBe(0x2d)
  })

  it('renders an unknown amount as an em dash, never as NaN', () => {
    expect(formatAmount(Number.NaN)).toBe('—')
    expect(formatAmount(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('moneyText — the non-SVG fallback', () => {
  it('puts the amount before the textual currency, for SMS and email', () => {
    expect(moneyText(150)).toBe(`150 ${RIYAL_TEXT}`)
    expect(moneyText(1234.5, 2)).toBe('1,234.50 ر.س')
  })

  it('does not invent a currency for an unknown amount', () => {
    expect(moneyText(Number.NaN)).toBe('—')
  })
})

describe('parseAmount', () => {
  it('treats an empty field as unknown, not as free', () => {
    // `Number('') === 0` — حقل سعر فارغ يصير «مجانًا» بدل «غير محدَّد».
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('   ')).toBeNull()
    expect(parseAmount(null)).toBeNull()
    expect(parseAmount(undefined)).toBeNull()
  })

  it('accepts grouped, spaced and Arabic-Indic digits', () => {
    expect(parseAmount('1,234.50')).toBe(1234.5)
    expect(parseAmount('1 234')).toBe(1234)
    expect(parseAmount('١٢٣٤')).toBe(1234)
    expect(parseAmount(150)).toBe(150)
  })

  it('rejects text that is not a number', () => {
    expect(parseAmount('abc')).toBeNull()
    expect(parseAmount('١٢a')).toBeNull()
  })
})
