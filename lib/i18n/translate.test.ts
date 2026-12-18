import { describe, expect, it } from 'vitest'
import { dirOf, normalizeLocale, otherLocale } from './config'
import { dictionarySize, hasArabic, normalizeKey, translate } from './translate'
import { messages } from './dictionary'

const dict: Record<string, string> = {
  'نظرة عامة': 'Overview',
  'طلبات الفحص': 'Inspection requests',
  'تم الإرسال بنجاح.': 'Sent successfully.',
  'نظرةٌ عامة': 'Overview (diacritics)',
}

describe('locale config', () => {
  it('normalizes unknown and regional values', () => {
    expect(normalizeLocale('en')).toBe('en')
    expect(normalizeLocale('en-US')).toBe('en')
    expect(normalizeLocale('AR')).toBe('ar')
    expect(normalizeLocale(null)).toBe('ar')
    expect(normalizeLocale('fr')).toBe('ar')
  })

  it('maps direction and toggles', () => {
    expect(dirOf('ar')).toBe('rtl')
    expect(dirOf('en')).toBe('ltr')
    expect(otherLocale('ar')).toBe('en')
    expect(otherLocale('en')).toBe('ar')
  })
})

describe('translate', () => {
  it('returns the Arabic source when locale is ar', () => {
    expect(translate('نظرة عامة', 'ar', dict)).toBe('نظرة عامة')
  })

  it('returns non-Arabic text untouched', () => {
    expect(translate('Fahes 2026', 'en', dict)).toBe('Fahes 2026')
    expect(hasArabic('Fahes')).toBe(false)
  })

  it('matches exact entries and keeps surrounding whitespace', () => {
    expect(translate('  نظرة عامة  ', 'en', dict)).toBe('  Overview  ')
  })

  it('matches through orthographic variants', () => {
    expect(translate('نظرة عامة', 'en', { 'نظره عامه': 'Overview' })).toBe('Overview')
    expect(translate('أحمد', 'en', { 'احمد': 'Ahmed' })).toBe('Ahmed')
    expect(normalizeKey('  إرسالٌ  الطلب  ')).toBe('ارسال الطلب')
  })

  it('keeps trailing punctuation and localises it', () => {
    expect(translate('طلبات الفحص؟', 'en', dict)).toBe('Inspection requests?')
    expect(translate('طلبات الفحص.', 'en', dict)).toBe('Inspection requests.')
    expect(translate('طلبات الفحص،', 'en', dict)).toBe('Inspection requests,')
  })

  it('falls back to Arabic when no entry exists', () => {
    expect(translate('نص غير مترجم', 'en', dict)).toBe('نص غير مترجم')
  })

  it('translates counted nouns generated in code', () => {
    expect(translate('7 سنوات', 'en', dict)).toBe('7 years')
    expect(translate('1 سنة', 'en', dict)).toBe('1 year')
    expect(translate('3 أيام', 'en', dict)).toBe('3 days')
    expect(translate('12 تذكرة', 'en', dict)).toBe('12 tickets')
  })

  it('prefers an explicit English argument in the translator', () => {
    const t = (ar: string, en?: string) => (en ?? translate(ar, 'en', dict))
    expect(t('نظرة عامة', 'Overview!')).toBe('Overview!')
  })

  it('rewrites ar-SA dates and times into English', () => {
    expect(translate('الجمعة، 18 ديسمبر 2026', 'en', dict)).toBe('Friday, 18 December 2026')
    expect(translate('18 ديسمبر 2026', 'en', dict)).toBe('18 Dec 2026')
    expect(translate('18 ديسمبر 2026، 7:42 م', 'en', dict)).toBe('18 Dec 2026, 7:42 PM')
    expect(translate('18\u200f/12\u200f/2026، 7:42 م', 'en', dict)).toBe('18/12/2026, 7:42 PM')
    expect(translate('٣\u200f/١٠\u200f/٢٠٢٦', 'en', dict)).toBe('03/10/2026')
    expect(translate('7:42 ص', 'en', dict)).toBe('7:42 AM')
    expect(translate('ديسمبر', 'en', { ديسمبر: 'December' })).toBe('December')
  })

  it('latinises Arabic-Indic digits that stand alone', () => {
    expect(translate('٥٠٠', 'en', dict)).toBe('500')
    expect(translate('5/٥', 'en', dict)).toBe('5/5')
    expect(translate('١٬٢٣٤', 'en', dict)).toBe('1,234')
  })

  it('handles counted nouns, units and console phrases', () => {
    expect(translate('2 شهران', 'en', dict)).toBe('2 months')
    expect(translate('سنتان', 'en', dict)).toBe('2 years')
    expect(translate('1 سنة و3 أشهر', 'en', dict)).toBe('1 year and 3 months')
    expect(translate('1,728 كم', 'en', dict)).toBe('1,728 km')
    expect(translate('500 ريال سعودي', 'en', dict)).toBe('500 SAR')
    expect(translate('0 طلبًا', 'en', dict)).toBe('0 requests')
    expect(translate('3 أحرف معتمدة', 'en', dict)).toBe('3 approved letters')
    expect(translate('534 د', 'en', dict)).toBe('534 min')
    expect(translate('الإجمالي 12', 'en', dict)).toBe('Total 12')
    expect(translate('المتوسط 3/يوم', 'en', dict)).toBe('Average 3/day')
    expect(translate('سبت: 0 طلب', 'en', dict)).toBe('Sat: 0 requests')
    expect(translate('2 فحص مكتمل من 7', 'en', dict)).toBe('2 completed inspections of 7')
  })

  it('translates middle-dot composites segment by segment', () => {
    expect(translate('1 غير مسندة · 0 حرجة', 'en', dict)).toBe('1 unassigned · 0 critical')
    expect(translate('· ملغي', 'en', { ملغي: 'Cancelled' })).toBe('· Cancelled')
    expect(translate('لكزس كامري · الدمام', 'en', dict)).toBe('لكزس كامري · الدمام')
  })

  it('keeps trailing brackets around a translated phrase', () => {
    expect(translate('عرض الكل (', 'en', { 'عرض الكل': 'View all' })).toBe('View all (')
  })
})

describe('dictionary', () => {
  it('has entries, all English values and no empty keys', () => {
    expect(dictionarySize(messages)).toBeGreaterThan(100)
    for (const [key, value] of Object.entries(messages)) {
      expect(key.trim().length).toBeGreaterThan(0)
      expect(value.trim().length).toBeGreaterThan(0)
      expect(hasArabic(value)).toBe(false)
    }
  })

  it('translates short user-typed values word by word and maps lone punctuation', () => {
    expect(translate('لكزس كامري 2021', 'en')).toBe('Lexus Camry 2021')
    expect(translate('الملقا', 'en')).toBe('Al Malqa')
    expect(translate('،', 'en')).toBe(',')
    expect(translate('هذا نص غير معروف تمامًا هنا', 'en')).toBe('هذا نص غير معروف تمامًا هنا')
  })
})
