import fs from 'node:fs'
import path from 'node:path'
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import sharp from 'sharp'
import {
  buildSellerQuestion,
  computeInspectionHealthScore,
  computeInspectionSectionHealth,
  expectedChecklistKeys,
  inspectionResultOptions,
  inspectionSections,
  listInspectionFindings,
  splitReportNotes,
} from '@/lib/inspection-report'
import { bookingFocusOptions, splitBookingFocus, splitBookingNotes } from '@/types/booking'
import type { Locale } from '@/lib/i18n/config'
import { pdfCopy, type PdfCopy } from './copy'
import { drawParagraph, lineHeightFor, measureText, wrapParagraph, type TextDirection } from './text'
import { downloadReportMedia, reportCode, type ReportDocumentData, type ReportDocumentMedia } from './data'

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 42
const CONTENT_W = PAGE_W - MARGIN * 2
const TOP = PAGE_H - 46
const BOTTOM = 64

const C = {
  ink: rgb(0.047, 0.11, 0.129),
  inkSoft: rgb(0.071, 0.188, 0.22),
  brass: rgb(0.659, 0.463, 0.227),
  brassDeep: rgb(0.541, 0.369, 0.169),
  brassLight: rgb(0.851, 0.706, 0.451),
  brassWash: rgb(0.976, 0.945, 0.89),
  paper: rgb(0.973, 0.969, 0.949),
  paper2: rgb(0.945, 0.937, 0.91),
  white: rgb(1, 1, 1),
  line: rgb(0.886, 0.882, 0.843),
  line2: rgb(0.925, 0.918, 0.882),
  muted: rgb(0.361, 0.424, 0.443),
  soft: rgb(0.725, 0.776, 0.776),
  paperDim: rgb(0.914, 0.949, 0.949),
}

type Tone = { bg: RGB; fg: RGB }
const TONES: Record<string, Tone> = {
  'سليم': { bg: rgb(0.89, 0.945, 0.918), fg: rgb(0.078, 0.42, 0.29) },
  'ملاحظة': { bg: rgb(0.965, 0.925, 0.851), fg: rgb(0.561, 0.357, 0.078) },
  'متضرر': { bg: rgb(0.965, 0.89, 0.875), fg: rgb(0.659, 0.216, 0.165) },
  'مرشوش': { bg: rgb(0.937, 0.91, 0.863), fg: rgb(0.541, 0.369, 0.169) },
  'مستبدل': { bg: rgb(0.894, 0.929, 0.941), fg: rgb(0.122, 0.333, 0.376) },
  'غير معروف': { bg: rgb(0.929, 0.925, 0.894), fg: rgb(0.361, 0.424, 0.443) },
}
const EMPTY_TONE: Tone = { bg: rgb(0.929, 0.925, 0.894), fg: rgb(0.361, 0.424, 0.443) }

function toneOf(result: string | null): Tone {
  return result && TONES[result] ? TONES[result] : EMPTY_TONE
}

function roundedPath(w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  if (rr === 0) return `M 0 0 H ${w} V ${h} H 0 Z`
  return [
    `M ${rr} 0`, `H ${w - rr}`, `A ${rr} ${rr} 0 0 1 ${w} ${rr}`,
    `V ${h - rr}`, `A ${rr} ${rr} 0 0 1 ${w - rr} ${h}`,
    `H ${rr}`, `A ${rr} ${rr} 0 0 1 0 ${h - rr}`,
    `V ${rr}`, `A ${rr} ${rr} 0 0 1 ${rr} 0`, 'Z',
  ].join(' ')
}

function roundRect(
  page: PDFPage,
  x: number,
  top: number,
  w: number,
  h: number,
  options: { fill?: RGB; border?: RGB; borderWidth?: number; radius?: number },
) {
  if (w <= 0 || h <= 0) return
  page.drawSvgPath(roundedPath(w, h, options.radius ?? 10), {
    x,
    y: top,
    color: options.fill,
    borderColor: options.border,
    borderWidth: options.border ? (options.borderWidth ?? 0.8) : 0,
  })
}

type FontBytes = { regular: Buffer; bold: Buffer }
let fontBytesCache: Promise<FontBytes> | null = null

function loadFontBytes(): Promise<FontBytes> {
  if (!fontBytesCache) {
    const dir = path.join(process.cwd(), 'assets', 'fonts')
    fontBytesCache = Promise.all([
      fs.promises.readFile(path.join(dir, 'Alexandria-Regular.ttf')),
      fs.promises.readFile(path.join(dir, 'Alexandria-Bold.ttf')),
    ]).then(([regular, bold]) => ({ regular, bold })).catch((error) => {
      fontBytesCache = null
      throw error
    })
  }
  return fontBytesCache
}

/** Keeps the last `limit` characters of a filename when it is too wide. */
function fitText(text: string, font: PDFFont, size: number, maxWidth: number) {
  if (measureText(text, font, size) <= maxWidth) return text
  let trimmed = text
  while (trimmed.length > 4 && measureText(`…${trimmed}`, font, size) > maxWidth) trimmed = trimmed.slice(0, -1)
  return `…${trimmed}`
}

class ReportDocumentBuilder {
  readonly pdf: PDFDocument
  readonly copy: PdfCopy
  readonly data: ReportDocumentData
  readonly locale: Locale
  readonly fonts: { regular: PDFFont; bold: PDFFont }
  readonly images: Map<string, { bytes: Uint8Array; width: number; height: number }>
  pages: PDFPage[] = []
  page!: PDFPage
  y = TOP

  constructor(input: {
    pdf: PDFDocument
    copy: PdfCopy
    data: ReportDocumentData
    locale: Locale
    fonts: { regular: PDFFont; bold: PDFFont }
    images: Map<string, { bytes: Uint8Array; width: number; height: number }>
  }) {
    this.pdf = input.pdf
    this.copy = input.copy
    this.data = input.data
    this.locale = input.locale
    this.fonts = input.fonts
    this.images = input.images
    this.addPage()
  }

  get rtl() {
    return !this.copy.en
  }

  get alignEnd() {
    return this.rtl ? 'right' : 'left'
  }

  get alignStart() {
    return this.rtl ? 'left' : 'right'
  }

  addPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H])
    this.pages.push(this.page)
    this.y = TOP
  }

  ensure(height: number) {
    if (this.y - height < BOTTOM) this.addPage()
  }

  space(height: number) {
    this.y -= height
  }

  /** Draws a wrapped paragraph at `top` and returns the next top edge. */
  paragraph(
    text: string,
    x: number,
    top: number,
    width: number,
    options: { font: PDFFont; size: number; color: RGB; dir?: TextDirection; align?: 'start' | 'center' | 'end' | 'left' | 'right'; lineHeight?: number },
  ) {
    const lineHeight = options.lineHeight ?? lineHeightFor(options.size)
    const lines = wrapParagraph(text, options.font, options.size, width, options.dir)
    drawParagraph(this.page, text, {
      x,
      y: top - options.size * 0.95,
      width,
      font: options.font,
      size: options.size,
      color: options.color,
      lineHeight,
      dir: options.dir,
      align: options.align,
    })
    return top - lines.length * lineHeight
  }

  paraHeight(text: string, font: PDFFont, size: number, width: number, dir?: TextDirection) {
    return wrapParagraph(text, font, size, width, dir).length * lineHeightFor(size)
  }

  pill(text: string, x: number, top: number, tone: Tone, align: 'left' | 'right' | 'center' = 'left') {
    const size = 8.2
    const textWidth = measureText(text, this.fonts.bold, size)
    const width = textWidth + 16
    const height = 16
    const left = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x
    roundRect(this.page, left, top, width, height, { fill: tone.bg, radius: 8 })
    this.paragraph(text, left, top - (height - size * 1.02) / 2, width, {
      font: this.fonts.bold, size, color: tone.fg, align: 'center',
    })
    return width
  }

  // ── Cover band ────────────────────────────────────────────────────────────
  drawCover() {
    const headerTop = TOP
    const headerH = 142
    roundRect(this.page, MARGIN, headerTop, CONTENT_W, headerH, { fill: C.ink, radius: 16 })
    // Brass rule on the inline-start edge (right in RTL, left in LTR).
    const accentX = this.rtl ? MARGIN + CONTENT_W - 3 : MARGIN
    roundRect(this.page, accentX, headerTop - 20, 3, headerH - 40, { fill: C.brass, radius: 1.5 })

    const stampW = 84
    const stampH = 58
    const stampLeft = this.rtl ? MARGIN + 22 : MARGIN + CONTENT_W - 22 - stampW
    const stampTop = headerTop - 34

    // Text area keeps clear of the stamp on both directions.
    const textX = this.rtl ? MARGIN + 22 + stampW + 16 : MARGIN + 22
    const textW = CONTENT_W - 22 - (22 + stampW + 16)

    this.paragraph(this.copy.kicker, textX, headerTop - 24, textW, {
      font: this.fonts.bold, size: 9.5, color: C.brassLight, align: this.alignEnd, dir: 'auto',
    })
    const vehicle = this.data.inspection.vehicle
    this.paragraph(`${vehicle.make} ${vehicle.model} ${vehicle.year}`, textX, headerTop - 40, textW, {
      font: this.fonts.bold, size: 23, color: C.paper, align: this.alignEnd, dir: 'auto',
    })
    const metaTop = headerTop - 82
    let nextTop = this.paragraph(`${this.copy.orderNo} ${this.data.inspection.id}`, textX, metaTop, textW, {
      font: this.fonts.regular, size: 8.8, color: C.paperDim, align: this.alignEnd, dir: 'auto',
    })
    nextTop = this.paragraph(`${this.copy.submittedAt} ${this.copy.date(this.data.submittedAt)}`, textX, nextTop + 1, textW, {
      font: this.fonts.regular, size: 8.8, color: C.paperDim, align: this.alignEnd, dir: 'auto',
    })
    this.paragraph(`${this.data.inspection.city}${this.copy.en ? ', ' : '، '}${this.data.inspection.district}`, textX, nextTop + 1, textW, {
      font: this.fonts.regular, size: 8.8, color: C.paperDim, align: this.alignEnd, dir: 'auto',
    })

    // Stamp on the opposite side of the text.
    roundRect(this.page, stampLeft, stampTop, stampW, stampH, { border: C.brassLight, borderWidth: 1.1, radius: 10 })
    this.paragraph(this.copy.stampTitle, stampLeft, stampTop - 13, stampW, {
      font: this.fonts.bold, size: 13.5, color: C.brassLight, align: 'center', dir: 'auto',
    })
    this.paragraph(this.copy.stampSmall, stampLeft, stampTop - 35, stampW, {
      font: this.fonts.regular, size: 7.4, color: C.soft, align: 'center', dir: 'auto',
    })

    this.y = headerTop - headerH - 18
  }

  // ── Summary card ──────────────────────────────────────────────────────────
  drawSummary() {
    const { copy, data, fonts } = this
    const total = expectedChecklistKeys.length
    const results = data.checklist
    const findings = listInspectionFindings(results)
    const health = computeInspectionHealthScore(results)
    const tally = [...inspectionResultOptions, null]
      .map((result) => ({
        result,
        count: expectedChecklistKeys.filter((key) => (results[key] ?? null) === result).length,
      }))
      .filter(({ count }) => count > 0)

    const innerPad = 18
    const innerX = MARGIN + innerPad
    const innerW = CONTENT_W - innerPad * 2

    const verdict = copy.verdict(findings.length, total)
    const note = copy.verdictNote(findings.length, total)
    const verdictH = this.paraHeight(verdict, fonts.bold, 17, innerW)
    const noteH = this.paraHeight(note, fonts.regular, 9.2, innerW)

    // Tally chips: [mark] label count
    const chipSize = 8.2
    const chipH = 20
    const chipGap = 6
    const chips = tally.map(({ result, count }) => {
      const label = result ?? copy.unrecorded
      const text = copy.en ? `${copy.t(label)}  ${copy.number(count)}` : `${label}  ${copy.number(count)}`
      const width = measureText(text, fonts.bold, chipSize) + 16 + 12
      return { text, width, tone: toneOf(result) }
    })
    const chipRows: { items: typeof chips; width: number }[] = []
    let row: typeof chips = []
    let rowWidth = 0
    for (const chip of chips) {
      const addition = row.length > 0 ? chipGap + chip.width : chip.width
      if (row.length > 0 && rowWidth + addition > innerW) {
        chipRows.push({ items: row, width: rowWidth })
        row = [chip]
        rowWidth = chip.width
      } else {
        row.push(chip)
        rowWidth += addition
      }
    }
    if (row.length > 0) chipRows.push({ items: row, width: rowWidth })
    const tallyH = chipRows.length * chipH + Math.max(0, chipRows.length - 1) * chipGap

    const barH = 9
    const scoreLabel = copy.scoreLabel(health.score)
    const scoreNote = copy.scoreNote(health.assessedItems)
    const scoreLabelH = lineHeightFor(9.6)
    const scoreNoteH = this.paraHeight(scoreNote, fonts.regular, 8.4, innerW)
    const excluded = health.excluded.painted + health.excluded.replaced + health.excluded.unknown > 0
    const excludedH = excluded ? this.paraHeight(copy.excludedNote, fonts.regular, 8.4, innerW) : 0

    const cardH = innerPad + verdictH + 2 + noteH + 12 + barH + 12 + tallyH + 14
      + scoreLabelH + 4 + scoreNoteH + (excluded ? 2 + excludedH : 0) + innerPad

    this.ensure(cardH + 8)
    const cardTop = this.y
    roundRect(this.page, MARGIN, cardTop, CONTENT_W, cardH, { fill: C.paper, border: C.line, radius: 14 })

    let cursor = cardTop - innerPad
    cursor = this.paragraph(verdict, innerX, cursor, innerW, {
      font: fonts.bold, size: 17, color: C.ink, align: this.alignEnd, dir: 'auto',
    })
    cursor -= 2
    cursor = this.paragraph(note, innerX, cursor, innerW, {
      font: fonts.regular, size: 9.2, color: C.muted, align: this.alignEnd, dir: 'auto',
    })
    cursor -= 12

    // Distribution bar — segments follow the inline direction (RTL: first at right).
    const barTop = cursor
    const totalCount = tally.reduce((sum, item) => sum + item.count, 0) || 1
    let barX = this.rtl ? innerX + innerW : innerX
    for (const item of tally) {
      const segmentW = Math.max(3, (innerW * item.count) / totalCount)
      const left = this.rtl ? barX - segmentW : barX
      roundRect(this.page, left, barTop, Math.max(1, segmentW - 1.5), barH, { fill: toneOf(item.result).fg, radius: 2 })
      barX += this.rtl ? -segmentW : segmentW
    }
    cursor -= barH + 12

    // Tally chips
    for (const chipRow of chipRows) {
      let chipX = this.rtl ? innerX + innerW : innerX
      for (const chip of chipRow.items) {
        const left = this.rtl ? chipX - chip.width : chipX
        roundRect(this.page, left, cursor, chip.width, chipH, { fill: C.white, border: C.line, radius: 10 })
        // Colour dot
        this.page.drawCircle({ x: left + 10, y: cursor - chipH / 2, size: 3.2, color: chip.tone.fg })
        this.paragraph(chip.text, left + 16, cursor - (chipH - chipSize * 1.02) / 2, chip.width - 22, {
          font: fonts.bold, size: chipSize, color: C.ink, align: 'start', dir: 'auto',
        })
        chipX += this.rtl ? -(chip.width + chipGap) : chip.width + chipGap
      }
      cursor -= chipH + chipGap
    }
    cursor += chipGap // undo last gap
    cursor -= 14

    // Rule separator
    this.page.drawLine({
      start: { x: innerX, y: cursor + 4 },
      end: { x: innerX + innerW, y: cursor + 4 },
      thickness: 0.7,
      color: C.line,
    })
    cursor -= 8
    cursor = this.paragraph(scoreLabel, innerX, cursor, innerW, {
      font: fonts.bold, size: 9.6, color: C.ink, align: this.alignEnd, dir: 'auto',
    })
    cursor -= 3
    cursor = this.paragraph(scoreNote, innerX, cursor, innerW, {
      font: fonts.regular, size: 8.4, color: C.muted, align: this.alignEnd, dir: 'auto',
    })
    if (excluded) {
      cursor -= 2
      this.paragraph(copy.excludedNote, innerX, cursor, innerW, {
        font: fonts.regular, size: 8.4, color: C.muted, align: this.alignEnd, dir: 'auto',
      })
    }
    this.y = cardTop - cardH - 20
  }

  sectionHeading(title: string, subtitle?: string) {
    const { copy, fonts } = this
    const titleH = this.paraHeight(title, fonts.bold, 13, CONTENT_W, 'auto')
    const subtitleH = subtitle ? this.paraHeight(subtitle, fonts.regular, 8.8, CONTENT_W, 'auto') : 0
    const height = titleH + (subtitle ? 1 + subtitleH : 0) + 12
    this.ensure(height + 26)
    let cursor = this.y
    // Brass tick before the title
    const tickY = cursor - 4
    roundRect(this.page, this.rtl ? MARGIN + CONTENT_W - 3 : MARGIN, tickY, 3, 14, { fill: C.brass, radius: 1.5 })
    const textX = this.rtl ? MARGIN : MARGIN + 12
    const textW = CONTENT_W - 12
    cursor = this.paragraph(title, textX, cursor, textW, {
      font: fonts.bold, size: 13, color: C.ink, align: this.alignEnd, dir: 'auto',
    })
    if (subtitle) {
      cursor -= 1
      cursor = this.paragraph(subtitle, textX, cursor, textW, {
        font: fonts.regular, size: 8.8, color: C.muted, align: this.alignEnd, dir: 'auto',
      })
    }
    cursor -= 8
    this.page.drawLine({
      start: { x: MARGIN, y: cursor + 2 },
      end: { x: MARGIN + CONTENT_W, y: cursor + 2 },
      thickness: 0.7,
      color: C.line,
    })
    this.y = cursor - 8
  }

  // ── «اللي طلبته من الفاحص» ─────────────────────────────────────────────────
  drawAsked(focusAnswers: { name: string; answer: string }[], customerNote: string) {
    if (focusAnswers.length === 0 && !customerNote) return
    const { copy, fonts } = this
    this.sectionHeading(copy.askedTitle)
    const innerPad = 14
    const innerX = MARGIN + innerPad
    const innerW = CONTENT_W - innerPad * 2
    const labelW = Math.min(170, innerW * 0.38)
    const valueW = innerW - labelW - 14

    for (const item of focusAnswers) {
      const label = item.name
      const answer = item.answer
      const rowH = Math.max(
        this.paraHeight(label, fonts.bold, 9.6, labelW, 'auto'),
        this.paraHeight(answer, fonts.regular, 9.4, valueW, 'auto'),
      ) + 14
      this.ensure(rowH + 6)
      const top = this.y
      roundRect(this.page, MARGIN, top, CONTENT_W, rowH, { fill: C.white, border: C.line, radius: 9 })
      const barX = this.rtl ? MARGIN + CONTENT_W - 4 : MARGIN
      roundRect(this.page, barX, top - 1, 4, rowH - 2, { fill: C.brass, radius: 2 })
      const padY = 7
      if (this.rtl) {
        this.paragraph(label, innerX + valueW + 14, top - padY, labelW, {
          font: fonts.bold, size: 9.6, color: C.ink, align: 'start', dir: 'auto',
        })
        this.paragraph(answer, innerX, top - padY, valueW, {
          font: fonts.regular, size: 9.4, color: C.ink, align: 'start', dir: 'auto',
        })
      } else {
        this.paragraph(label, innerX, top - padY, labelW, {
          font: fonts.bold, size: 9.6, color: C.ink, align: 'start', dir: 'auto',
        })
        this.paragraph(answer, innerX + labelW + 14, top - padY, valueW, {
          font: fonts.regular, size: 9.4, color: C.ink, align: 'start', dir: 'auto',
        })
      }
      this.y = top - rowH - 6
    }

    if (customerNote) {
      const noteH = this.paraHeight(customerNote, fonts.regular, 9.2, innerW - 12, 'auto') + 14
      this.ensure(noteH + 10)
      const top = this.y
      roundRect(this.page, MARGIN, top, CONTENT_W, noteH, { fill: C.paper2, radius: 9 })
      this.paragraph(customerNote, innerX, top - 7, innerW - 12, {
        font: fonts.regular, size: 9.2, color: C.ink, align: 'start', dir: 'auto',
      })
      this.y = top - noteH - 6
    }
    this.y -= 12
  }

  // ── «ابدأ بهذه البنود» ─────────────────────────────────────────────────────
  drawFindings(findings: ReturnType<typeof listInspectionFindings>, itemNotes: Record<string, string>) {
    if (findings.length === 0) return
    const { copy, fonts } = this
    this.sectionHeading(copy.findingsTitle, copy.findingsSub)
    const innerPad = 13
    const badgeW = 76
    const textX = MARGIN + innerPad
    const textW = CONTENT_W - innerPad * 2 - badgeW - 10

    for (const finding of findings) {
      const label = copy.en ? copy.t(finding.label) : finding.label
      const section = copy.en ? copy.t(finding.sectionTitle) : finding.sectionTitle
      const result = finding.result ?? copy.unrecorded
      const resultLabel = copy.en && finding.result ? copy.t(finding.result) : result
      const note = itemNotes[finding.key] ?? ''
      const labelH = this.paraHeight(label, fonts.bold, 10, textW, 'auto')
      const sectionH = lineHeightFor(8)
      const noteH = note ? this.paraHeight(note, fonts.regular, 8.8, textW, 'auto') : 0
      const rowH = 12 + labelH + 1 + sectionH + (note ? 3 + noteH : 0) + 10
      this.ensure(rowH + 7)
      const top = this.y
      const tone = toneOf(finding.result)
      roundRect(this.page, MARGIN, top, CONTENT_W, rowH, { fill: C.white, border: C.line, radius: 10 })
      const barX = this.rtl ? MARGIN + CONTENT_W - 4 : MARGIN
      roundRect(this.page, barX, top - 1, 4, rowH - 2, { fill: tone.fg, radius: 2 })

      let cursor = top - 10
      if (this.rtl) {
        this.pill(resultLabel, MARGIN + innerPad, top - 10, tone, 'left')
        cursor = this.paragraph(label, textX + badgeW + 10, cursor, textW, {
          font: fonts.bold, size: 10, color: C.ink, align: 'start', dir: 'auto',
        })
        cursor -= 1
        cursor = this.paragraph(section, textX + badgeW + 10, cursor, textW, {
          font: fonts.regular, size: 8, color: C.muted, align: 'start', dir: 'auto',
        })
        if (note) {
          cursor -= 3
          this.paragraph(note, textX + badgeW + 10, cursor, textW, {
            font: fonts.regular, size: 8.8, color: C.ink, align: 'start', dir: 'auto',
          })
        }
      } else {
        this.pill(resultLabel, MARGIN + CONTENT_W - innerPad, top - 10, tone, 'right')
        cursor = this.paragraph(label, textX, cursor, textW, {
          font: fonts.bold, size: 10, color: C.ink, align: 'start', dir: 'auto',
        })
        cursor -= 1
        cursor = this.paragraph(section, textX, cursor, textW, {
          font: fonts.regular, size: 8, color: C.muted, align: 'start', dir: 'auto',
        })
        if (note) {
          cursor -= 3
          this.paragraph(note, textX, cursor, textW, {
            font: fonts.regular, size: 8.8, color: C.ink, align: 'start', dir: 'auto',
          })
        }
      }
      this.y = top - rowH - 7
    }
    this.y -= 10
  }

  // ── Checklist results ─────────────────────────────────────────────────────
  drawChecklist(itemNotes: Record<string, string>) {
    const { copy, fonts, data } = this
    const results = data.checklist
    const totalItems = inspectionSections.reduce((sum, section) => sum + section.items.length, 0)
    const recordedItems = inspectionSections.reduce(
      (sum, section) => sum + section.items.filter((item) => typeof results[`${section.id}:${item.id}`] === 'string').length,
      0,
    )
    const sectionHealth = computeInspectionSectionHealth(results)
    this.sectionHeading(copy.resultsTitle, copy.resultsSub(recordedItems, totalItems))

    const headerH = 26
    const badgeW = 74
    const rowX = MARGIN + 8
    const rowW = CONTENT_W - 16
    const labelW = rowW - badgeW - 10

    for (const section of inspectionSections) {
      const title = copy.en ? copy.t(section.title) : section.title
      const health = sectionHealth.find((item) => item.id === section.id)
      const allSound = section.items.every((item) => results[`${section.id}:${item.id}`] === 'سليم')
      const indicator = allSound ? copy.allSound : copy.sectionIndicator(health?.score ?? null, health?.assessedItems ?? 0)

      // Keep the section header together with at least its first item.
      const firstItem = section.items[0]
      const firstResult = results[`${section.id}:${firstItem.id}`] ?? null
      const firstNote = itemNotes[`${section.id}:${firstItem.id}`] ?? ''
      const firstLabel = copy.en ? copy.t(firstItem.label) : firstItem.label
      const firstRowH = this.itemRowHeight(firstLabel, firstNote)
      this.ensure(headerH + firstRowH + 8)

      // Section header band
      const bandTop = this.y
      roundRect(this.page, MARGIN, bandTop, CONTENT_W, headerH, { fill: C.paper2, radius: 8 })
      const numberLabel = String(inspectionSections.indexOf(section) + 1).padStart(2, '0')
      if (this.rtl) {
        this.paragraph(title, MARGIN + 12, bandTop - 5, CONTENT_W - 110, {
          font: fonts.bold, size: 10.5, color: C.ink, align: 'start', dir: 'auto',
        })
        this.paragraph(indicator, MARGIN + 12, bandTop - 8, CONTENT_W - 24, {
          font: fonts.regular, size: 8, color: C.muted, align: 'left', dir: 'rtl',
        })
        this.paragraph(numberLabel, MARGIN + CONTENT_W - 32, bandTop - 6, 22, {
          font: fonts.bold, size: 9, color: C.brassDeep, align: 'start', dir: 'auto',
        })
      } else {
        this.paragraph(numberLabel, MARGIN + 10, bandTop - 6, 22, {
          font: fonts.bold, size: 9, color: C.brassDeep, align: 'start', dir: 'auto',
        })
        this.paragraph(title, MARGIN + 36, bandTop - 5, CONTENT_W - 140, {
          font: fonts.bold, size: 10.5, color: C.ink, align: 'start', dir: 'auto',
        })
        this.paragraph(indicator, MARGIN + 12, bandTop - 8, CONTENT_W - 24, {
          font: fonts.regular, size: 8, color: C.muted, align: 'right', dir: 'ltr',
        })
      }
      this.y = bandTop - headerH

      for (const item of section.items) {
        const key = `${section.id}:${item.id}`
        const result = results[key] ?? null
        const note = itemNotes[key] ?? ''
        const label = copy.en ? copy.t(item.label) : item.label
        const resultLabel = result ? (copy.en ? copy.t(result) : result) : copy.unrecorded
        const rowH = this.itemRowHeight(label, note)
        this.ensure(rowH + 2)
        const top = this.y
        const tone = toneOf(result)
        const labelH = this.paraHeight(label, fonts.regular, 9.2, labelW, 'auto')
        if (this.rtl) {
          this.pill(resultLabel, rowX, top - 7, tone, 'left')
          let cursor = this.paragraph(label, rowX + badgeW + 10, top - 5, labelW, {
            font: fonts.regular, size: 9.2, color: result === 'سليم' ? C.muted : C.ink, align: 'start', dir: 'auto',
          })
          if (note) {
            cursor -= 1
            this.paragraph(note, rowX + badgeW + 10, cursor, labelW, {
              font: fonts.regular, size: 8.2, color: C.muted, align: 'start', dir: 'auto',
            })
          }
        } else {
          this.pill(resultLabel, rowX + rowW, top - 7, tone, 'right')
          let cursor = this.paragraph(label, rowX, top - 5, labelW, {
            font: fonts.regular, size: 9.2, color: result === 'سليم' ? C.muted : C.ink, align: 'start', dir: 'auto',
          })
          if (note) {
            cursor -= 1
            this.paragraph(note, rowX, cursor, labelW, {
              font: fonts.regular, size: 8.2, color: C.muted, align: 'start', dir: 'auto',
            })
          }
        }
        void labelH
        // Hairline under the row
        this.page.drawLine({
          start: { x: MARGIN + 6, y: top - rowH + 1 },
          end: { x: MARGIN + CONTENT_W - 6, y: top - rowH + 1 },
          thickness: 0.5,
          color: C.line2,
        })
        this.y = top - rowH
      }
      this.y -= 10
    }
  }

  itemRowHeight(label: string, note: string) {
    const { fonts } = this
    const badgeW = 74
    const labelW = CONTENT_W - 16 - badgeW - 10
    const labelH = this.paraHeight(label, fonts.regular, 9.2, labelW, 'auto')
    const noteH = note ? this.paraHeight(note, fonts.regular, 8.2, labelW, 'auto') : 0
    return Math.max(24, 10 + labelH + (note ? 1 + noteH : 0) + 8)
  }

  // ── Inspector notes ───────────────────────────────────────────────────────
  drawInspectorNotes(notes: string) {
    if (!notes) return
    const { copy, fonts } = this
    const innerPad = 14
    const innerW = CONTENT_W - innerPad * 2
    const textH = this.paraHeight(notes, fonts.regular, 9.2, innerW - 8, 'auto')
    const cardH = 10 + lineHeightFor(9.4) + 4 + textH + 12
    this.ensure(cardH + 6)
    const top = this.y
    roundRect(this.page, MARGIN, top, CONTENT_W, cardH, { fill: C.brassWash, border: C.line2, radius: 10 })
    const barX = this.rtl ? MARGIN + CONTENT_W - 4 : MARGIN
    roundRect(this.page, barX, top - 1, 4, cardH - 2, { fill: C.brass, radius: 2 })
    let cursor = this.paragraph(copy.inspectorNotes, MARGIN + innerPad, top - 10, innerW - 8, {
      font: fonts.bold, size: 9.4, color: C.brassDeep, align: this.alignEnd, dir: 'auto',
    })
    cursor -= 4
    this.paragraph(notes, MARGIN + innerPad, cursor, innerW - 8, {
      font: fonts.regular, size: 9.2, color: C.ink, align: this.alignEnd, dir: 'auto',
    })
    this.y = top - cardH - 14
  }

  // ── Media ─────────────────────────────────────────────────────────────────
  drawMedia(media: ReportDocumentMedia[]) {
    if (media.length === 0) return
    const { copy, fonts } = this
    const images = media.filter((item) => item.type === 'image')
    const videos = media.filter((item) => item.type === 'video')
    const docs = media.filter((item) => item.type === 'document')
    const summary = copy.attachmentsCount(images.length, videos.length, docs.length)
    this.sectionHeading(copy.mediaTitle, summary ? `${copy.mediaSub} ${summary}` : copy.mediaSub)

    const gap = 10
    const colW = (CONTENT_W - gap) / 2
    const imageBoxH = 132
    const captionH = 18
    const cellH = imageBoxH + captionH
    const embeddable: ReportDocumentMedia[] = []
    let skipped = 0
    for (const item of images) {
      if (this.images.has(item.id)) embeddable.push(item)
      else skipped += 1
    }

    // Photo grid (two per row)
    for (let index = 0; index < embeddable.length; index += 2) {
      this.ensure(cellH + gap)
      const pair = embeddable.slice(index, index + 2)
      for (let col = 0; col < pair.length; col += 1) {
        const item = pair[col]
        // RTL: first cell on the right; LTR: first cell on the left.
        const slot = this.rtl ? 1 - col : col
        const left = MARGIN + slot * (colW + gap)
        const top = this.y
        roundRect(this.page, left, top, colW, cellH, { fill: C.paper2, border: C.line, radius: 10 })
        const image = this.images.get(item.id)
        if (image) {
          const boxW = colW - 10
          const boxH = imageBoxH - 10
          const embedded = this.embeddedImages.get(item.id)
          if (embedded) {
            this.page.drawImage(embedded, { x: left + 5, y: top - 5 - boxH, width: boxW, height: boxH })
          }
        }
        const caption = `${copy.en ? copy.t(item.category) : item.category} · ${copy.number(index + col + 1)}`
        this.paragraph(fitText(caption, fonts.bold, 7.6, colW - 16), left + 8, top - imageBoxH - 2, colW - 16, {
          font: fonts.bold, size: 7.6, color: C.muted, align: 'start', dir: 'auto',
        })
      }
      this.y -= cellH + gap
    }

    if (skipped > 0) {
      const line = copy.skippedImages(skipped)
      const h = this.paraHeight(line, fonts.regular, 8.4, CONTENT_W, 'auto') + 4
      this.ensure(h)
      this.y = this.paragraph(line, MARGIN, this.y, CONTENT_W, {
        font: fonts.regular, size: 8.4, color: C.muted, align: this.alignEnd, dir: 'auto',
      })
    }

    // Videos
    for (const item of videos) {
      const label = `${copy.en ? copy.t(item.category) : item.category} — ${copy.videoPlaceholder}`
      const textH = this.paraHeight(label, fonts.regular, 8.6, CONTENT_W - 28, 'auto')
      const h = textH + 16
      this.ensure(h + 6)
      const top = this.y
      roundRect(this.page, MARGIN, top, CONTENT_W, h, { fill: C.paper2, border: C.line, radius: 8 })
      this.paragraph(label, MARGIN + 14, top - 8, CONTENT_W - 28, {
        font: fonts.regular, size: 8.6, color: C.muted, align: this.alignEnd, dir: 'auto',
      })
      this.y = top - h - 6
    }

    // PDF attachments list
    if (docs.length > 0) {
      this.ensure(24 + docs.length * 18)
      this.y = this.paragraph(copy.pdfGroup, MARGIN, this.y, CONTENT_W, {
        font: fonts.bold, size: 9.2, color: C.ink, align: this.alignEnd, dir: 'auto',
      })
      this.y -= 4
      for (const doc of docs) {
        this.ensure(18)
        const top = this.y
        const name = fitText(doc.fileName || 'PDF', fonts.regular, 8.6, CONTENT_W - 80)
        const category = copy.en ? copy.t(doc.category) : doc.category
        this.paragraph(`${name}  ·  ${category}`, MARGIN, top, CONTENT_W, {
          font: fonts.regular, size: 8.6, color: C.ink, align: this.alignEnd, dir: 'auto',
        })
        this.page.drawLine({
          start: { x: MARGIN, y: top - 16 },
          end: { x: MARGIN + CONTENT_W, y: top - 16 },
          thickness: 0.5,
          color: C.line2,
        })
        this.y = top - 18
      }
    }
    this.y -= 12
  }

  embeddedImages = new Map<string, Awaited<ReturnType<PDFDocument['embedJpg']>>>()

  // ── Seller questions ──────────────────────────────────────────────────────
  sellerQuestion(label: string, result: string) {
    const { copy } = this
    if (!copy.en) return buildSellerQuestion(label, result)
    const resultLabel = copy.t(result)
    const recorded = `Result of “${label}” in the inspection report: “${resultLabel}”.`
    switch (result) {
      case 'متضرر': return `${recorded} What do you know about it, and since when?`
      case 'ملاحظة': return `${recorded} Do you have any details about it?`
      case 'مرشوش': return `${recorded} When was it repainted, and why?`
      case 'مستبدل': return `${recorded} When was it replaced, and do you have the invoice?`
      default: return `${recorded} Do you have any information about this item’s condition?`
    }
  }

  drawQuestions(findings: ReturnType<typeof listInspectionFindings>) {
    const questions = findings.flatMap((finding) => finding.result === null ? [] : [{
      key: finding.key,
      text: this.sellerQuestion(
        `${this.copy.en ? this.copy.t(finding.sectionTitle) : finding.sectionTitle}: ${this.copy.en ? this.copy.t(finding.label) : finding.label}`,
        finding.result,
      ),
    }])
    if (questions.length === 0) return
    const { copy, fonts } = this
    this.sectionHeading(copy.questionsTitle, copy.questionsSub)
    const numberW = 22
    const textW = CONTENT_W - numberW - 12
    questions.forEach((question, index) => {
      const text = question.text
      const h = this.paraHeight(text, fonts.regular, 9.2, textW, 'auto') + 10
      this.ensure(h + 5)
      const top = this.y
      const numberX = this.rtl ? MARGIN + CONTENT_W - numberW : MARGIN
      roundRect(this.page, numberX, top - 4, numberW, 18, { fill: C.brassWash, radius: 9 })
      this.paragraph(copy.number(index + 1), numberX, top - 6, numberW, {
        font: fonts.bold, size: 8.4, color: C.brassDeep, align: 'center', dir: 'ltr',
      })
      const textX = this.rtl ? MARGIN : MARGIN + numberW + 10
      this.paragraph(text, textX, top - 3, textW, {
        font: fonts.regular, size: 9.2, color: C.ink, align: this.alignEnd, dir: 'auto',
      })
      this.page.drawLine({
        start: { x: MARGIN, y: top - h + 1 },
        end: { x: MARGIN + CONTENT_W, y: top - h + 1 },
        thickness: 0.5,
        color: C.line2,
      })
      this.y = top - h - 4
    })
    this.y -= 12
  }

  // ── Vehicle details ───────────────────────────────────────────────────────
  drawVehicleInfo() {
    const { copy, fonts, data } = this
    const vehicle = data.inspection.vehicle
    const fields: { label: string; value: string }[] = [
      { label: copy.vehicle, value: `${vehicle.make} ${vehicle.model}` },
      { label: copy.year, value: String(vehicle.year) },
      { label: copy.mileage, value: vehicle.mileage !== null ? `${copy.number(vehicle.mileage)} ${copy.km}` : copy.notMentioned },
      { label: copy.color, value: vehicle.color || copy.notMentioned },
      { label: copy.plate, value: vehicle.plateNumber || copy.notMentioned },
      { label: copy.vin, value: vehicle.vin || copy.notMentioned },
      ...(data.inspectorName ? [{ label: copy.inspector, value: data.inspectorName }] : []),
      { label: copy.serviceType, value: data.inspection.services.join('، ') || copy.fullInspection },
      {
        label: copy.location,
        value: [`${data.inspection.city}، ${data.inspection.district}`, data.inspection.address].filter(Boolean).join('، '),
      },
    ]
    this.sectionHeading(copy.vehicleTitle, copy.vehicleSub)

    const pad = 14
    const colGap = 16
    const colW = (CONTENT_W - pad * 2 - colGap) / 2
    const rows: typeof fields[] = []
    for (let index = 0; index < fields.length; index += 2) rows.push(fields.slice(index, index + 2))
    const labelSize = 7.8
    const valueSize = 9.4
    const rowHeights = rows.map((row) => Math.max(...row.map((field) => (
      lineHeightFor(labelSize) + this.paraHeight(field.value, fonts.bold, valueSize, colW, 'auto')
    ))) + 10)
    const cardH = pad * 2 + rowHeights.reduce((sum, height) => sum + height, 0)
    this.ensure(cardH + 8)
    const top = this.y
    roundRect(this.page, MARGIN, top, CONTENT_W, cardH, { fill: C.white, border: C.line, radius: 12 })
    let cursor = top - pad
    rows.forEach((row, rowIndex) => {
      row.forEach((field, colIndex) => {
        // RTL: first field on the right column.
        const slot = this.rtl ? 1 - colIndex : colIndex
        const left = MARGIN + pad + slot * (colW + colGap)
        let cellCursor = cursor
        cellCursor = this.paragraph(field.label, left, cellCursor, colW, {
          font: fonts.regular, size: labelSize, color: C.muted, align: 'start', dir: 'auto',
        })
        this.paragraph(field.value, left, cellCursor, colW, {
          font: fonts.bold, size: valueSize, color: C.ink, align: 'start', dir: 'auto',
        })
      })
      cursor -= rowHeights[rowIndex]
      if (rowIndex < rows.length - 1) {
        this.page.drawLine({
          start: { x: MARGIN + pad, y: cursor + 4 },
          end: { x: MARGIN + CONTENT_W - pad, y: cursor + 4 },
          thickness: 0.5,
          color: C.line2,
        })
      }
    })
    this.y = top - cardH - 16
  }

  drawLimits() {
    const { copy, fonts } = this
    const pad = 14
    const innerW = CONTENT_W - pad * 2
    const titleH = lineHeightFor(9.4)
    const textH = this.paraHeight(copy.limitsText, fonts.regular, 8.6, innerW, 'auto')
    const cardH = pad * 2 + titleH + 4 + textH
    this.ensure(cardH + 8)
    const top = this.y
    roundRect(this.page, MARGIN, top, CONTENT_W, cardH, { fill: C.paper2, radius: 10 })
    let cursor = this.paragraph(copy.limitsTitle, MARGIN + pad, top - pad, innerW, {
      font: fonts.bold, size: 9.4, color: C.ink, align: this.alignEnd, dir: 'auto',
    })
    cursor -= 4
    this.paragraph(copy.limitsText, MARGIN + pad, cursor, innerW, {
      font: fonts.regular, size: 8.6, color: C.muted, align: this.alignEnd, dir: 'auto',
    })
    this.y = top - cardH
  }

  drawClosing() {
    const { copy, fonts } = this
    const code = reportCode(this.data.inspection.id)
    const title = copy.en ? `End of report · ${code}` : `نهاية التقرير · ${code}`
    this.ensure(64)
    this.y -= 10
    this.page.drawLine({
      start: { x: MARGIN + CONTENT_W / 2 - 28, y: this.y },
      end: { x: MARGIN + CONTENT_W / 2 + 28, y: this.y },
      thickness: 1.2,
      color: C.brass,
    })
    this.y -= 8
    this.y = this.paragraph(title, MARGIN, this.y, CONTENT_W, {
      font: fonts.bold, size: 9, color: C.brassDeep, align: 'center', dir: 'auto',
    })
    this.y = this.paragraph(copy.issued, MARGIN, this.y, CONTENT_W, {
      font: fonts.regular, size: 7.8, color: C.muted, align: 'center', dir: 'auto',
    })
  }

  // ── Footers ───────────────────────────────────────────────────────────────
  drawFooters() {
    const { copy, fonts } = this
    const total = this.pages.length
    const code = reportCode(this.data.inspection.id)
    this.pages.forEach((page, index) => {
      page.drawLine({
        start: { x: MARGIN, y: 42 },
        end: { x: PAGE_W - MARGIN, y: 42 },
        thickness: 0.6,
        color: C.line,
      })
      page.drawText(`${copy.footerLatin} · ${code}`, {
        x: MARGIN, y: 30, size: 6.8, font: fonts.bold, color: C.brassDeep,
      })
      // Center: issued line, small and muted.
      const issuedW = measureText(copy.issued, fonts.regular, 6.8, 'rtl')
      drawParagraph(page, copy.issued, {
        x: MARGIN, y: 30, width: CONTENT_W, font: fonts.regular, size: 6.8, color: C.muted,
        align: 'center', dir: 'auto',
      })
      void issuedW
      const pageLabel = copy.pageOf(index + 1, total)
      drawParagraph(page, pageLabel, {
        x: PAGE_W - MARGIN - 140, y: 30, width: 140, font: fonts.regular, size: 6.8, color: C.muted,
        align: 'right', dir: 'auto',
      })
    })
  }
}

const MAX_EMBED_IMAGES = 60
const IMAGE_CONCURRENCY = 3

async function prepareImage(objectPath: string): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  const raw = await downloadReportMedia(objectPath)
  if (!raw) return null
  try {
    const output = await sharp(Buffer.from(raw))
      .rotate()
      // Fixed 960×488 (≈ the 2:1 photo cell) so every cell fills edge to edge.
      .resize({ width: 960, height: 488, fit: 'cover', position: 'attention', withoutEnlargement: false })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer()
    const meta = await sharp(output).metadata()
    if (!meta.width || !meta.height) return null
    return { bytes: new Uint8Array(output), width: meta.width, height: meta.height }
  } catch (error) {
    console.error('Report PDF image conversion failed', objectPath, error)
    return null
  }
}

async function prepareImages(media: ReportDocumentMedia[]) {
  const images = media.filter((item) => item.type === 'image').slice(0, MAX_EMBED_IMAGES)
  const map = new Map<string, { bytes: Uint8Array; width: number; height: number }>()
  let cursor = 0
  async function worker() {
    while (cursor < images.length) {
      const item = images[cursor]
      cursor += 1
      const prepared = await prepareImage(item.objectPath)
      if (prepared) map.set(item.id, prepared)
    }
  }
  await Promise.all(Array.from({ length: Math.min(IMAGE_CONCURRENCY, images.length) }, () => worker()))
  return map
}

export type BuildReportPdfOptions = { locale: Locale }

/** Builds the complete A4 inspection report PDF. */
export async function buildReportPdf(data: ReportDocumentData, options: BuildReportPdfOptions): Promise<Uint8Array> {
  const { locale } = options
  const copy = pdfCopy(locale)
  const fontBytes = await loadFontBytes()

  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const [regular, bold] = await Promise.all([
    pdf.embedFont(fontBytes.regular, { subset: true }),
    pdf.embedFont(fontBytes.bold, { subset: true }),
  ])

  const preparedImages = await prepareImages(data.media)
  const images = new Map<string, { bytes: Uint8Array; width: number; height: number }>()
  const embedded = new Map<string, Awaited<ReturnType<PDFDocument['embedJpg']>>>()
  for (const [id, image] of preparedImages) {
    try {
      const embeddedImage = await pdf.embedJpg(image.bytes)
      embedded.set(id, embeddedImage)
      images.set(id, image)
    } catch (error) {
      console.error('Report PDF image embedding failed', id, error)
    }
  }

  const builder = new ReportDocumentBuilder({ pdf, copy, data, locale, fonts: { regular, bold }, images })
  builder.embeddedImages = embedded

  builder.drawCover()
  builder.drawSummary()

  const { itemNotes, general: inspectorNotes } = splitReportNotes(data.notes)
  const { focus, rest: customerNotes } = splitBookingFocus(splitBookingNotes(data.inspection.notes).text)
  const checklistResults = data.checklist
  const findings = listInspectionFindings(checklistResults)
  const focusAnswers = focus.map((name) => {
    const sectionId = bookingFocusOptions.find((option) => option.name === name)?.section
    const section = inspectionSections.find((item) => item.id === sectionId)
    const notSound = findings.filter((finding) => finding.key.startsWith(`${sectionId}:`))
    const recorded = section?.items.filter((item) => checklistResults[`${sectionId}:${item.id}`]).length ?? 0
    const separator = copy.en ? ', ' : '، '
    return {
      name: copy.en ? copy.t(name) : name,
      answer: recorded === 0
        ? (copy.en ? 'No result recorded' : 'ما سُجلت نتيجة')
        : notSound.length > 0
          ? notSound.map((finding) => {
            const label = copy.en ? copy.t(finding.label) : finding.label
            const result = finding.result ? (copy.en ? copy.t(finding.result) : finding.result) : (copy.en ? 'Not recorded' : 'غير مسجل')
            return `${label}: ${result}`
          }).join(separator)
          : (copy.en ? 'All items were good at inspection time' : 'كل بنوده سليمة وقت الفحص'),
    }
  })

  builder.drawAsked(focusAnswers, customerNotes)
  builder.drawFindings(findings, itemNotes)
  builder.drawChecklist(itemNotes)
  builder.drawInspectorNotes(inspectorNotes)
  builder.drawMedia(data.media)
  builder.drawQuestions(findings)
  builder.drawVehicleInfo()
  builder.drawLimits()
  builder.drawClosing()
  builder.drawFooters()

  const code = reportCode(data.inspection.id)
  pdf.setTitle(`Fahes inspection report ${code}`)
  pdf.setAuthor('Fahes')
  pdf.setSubject(copy.en ? 'Vehicle inspection report' : 'تقرير فحص سيارة')
  pdf.setCreator('Fahes')
  pdf.setProducer('Fahes')
  pdf.setCreationDate(new Date())
  pdf.setModificationDate(new Date())

  return pdf.save()
}

