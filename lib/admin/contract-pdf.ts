import 'server-only'
import fs from 'node:fs'
import path from 'node:path'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { drawParagraph, paragraphHeight } from '@/lib/report-pdf/text'
import type { ContractRecord } from '@/lib/admin/recruitment'
import {
  contractTermText,
  contractTypeLabels,
  feeSummary,
} from '@/lib/admin/recruitment-rules'

/**
 * A4 PDF for an inspector contract, built with the same Arabic-aware text
 * engine as the inspection report (`lib/report-pdf/text.ts`) so RTL shaping and
 * mixed Arabic/Latin runs render correctly.
 */

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 46
const CONTENT_W = PAGE_W - MARGIN * 2
const TOP = PAGE_H - 52
const BOTTOM = 58

const C = {
  ink: rgb(0.047, 0.11, 0.129),
  inkSoft: rgb(0.086, 0.2, 0.227),
  brass: rgb(0.659, 0.463, 0.227),
  brassDeep: rgb(0.541, 0.369, 0.169),
  brassWash: rgb(0.976, 0.945, 0.89),
  paper: rgb(0.973, 0.969, 0.949),
  paper2: rgb(0.945, 0.937, 0.91),
  white: rgb(1, 1, 1),
  line: rgb(0.886, 0.882, 0.843),
  line2: rgb(0.925, 0.918, 0.882),
  muted: rgb(0.361, 0.424, 0.443),
  soft: rgb(0.55, 0.6, 0.6),
}

type FontBytes = { regular: Uint8Array; bold: Uint8Array }
let fontBytesCache: Promise<FontBytes> | null = null

function loadFontBytes(): Promise<FontBytes> {
  if (!fontBytesCache) {
    const dir = path.join(process.cwd(), 'assets', 'fonts')
    fontBytesCache = Promise.all([
      fs.promises.readFile(path.join(dir, 'Alexandria-Regular.ttf')),
      fs.promises.readFile(path.join(dir, 'Alexandria-Bold.ttf')),
    ])
      .then(([regular, bold]) => ({ regular, bold }))
      .catch((error) => {
        fontBytesCache = null
        throw error
      })
  }
  return fontBytesCache
}

type Fonts = { regular: PDFFont; bold: PDFFont }

class ContractPdfBuilder {
  pages: PDFPage[] = []
  page!: PDFPage
  y = TOP

  constructor(
    readonly pdf: PDFDocument,
    readonly fonts: Fonts,
    readonly contract: ContractRecord,
  ) {
    this.addPage()
  }

  addPage() {
    this.page = this.pdf.addPage([PAGE_W, PAGE_H])
    this.pages.push(this.page)
    this.y = TOP
  }

  ensure(height: number) {
    if (this.y - height < BOTTOM) this.addPage()
  }

  rect(x: number, top: number, w: number, h: number, options: { fill?: ReturnType<typeof rgb>; border?: ReturnType<typeof rgb>; radius?: number }) {
    if (w <= 0 || h <= 0) return
    this.page.drawRectangle({
      x,
      y: top - h,
      width: w,
      height: h,
      color: options.fill,
      borderColor: options.border,
      borderWidth: options.border ? 0.7 : undefined,
    })
  }

  /** Draws a right-aligned RTL paragraph and advances the cursor. */
  paragraph(text: string, options: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; width?: number; gap?: number } = {}) {
    const size = options.size ?? 10
    const font = options.bold ? this.fonts.bold : this.fonts.regular
    const width = options.width ?? CONTENT_W
    const color = options.color ?? C.inkSoft
    const height = paragraphHeight(text, font, size, width, 'rtl')
    this.ensure(height)
    const next = drawParagraph(this.page, text, {
      x: MARGIN,
      y: this.y - size,
      width,
      font,
      size,
      color,
      dir: 'rtl',
      align: 'right',
    })
    this.y = next - (options.gap ?? 6)
  }

  heading(text: string) {
    this.ensure(30)
    this.y -= 8
    this.rect(PAGE_W - MARGIN - 3, this.y + 2, 3, 14, { fill: C.brass, radius: 1.5 })
    this.paragraph(text, { size: 12, bold: true, color: C.ink, gap: 4 })
  }

  labelValue(label: string, value: string, width: number) {
    const font = this.fonts.regular
    const bold = this.fonts.bold
    const height = Math.max(
      paragraphHeight(label, bold, 8, width, 'rtl'),
      paragraphHeight(value, font, 10, width, 'rtl'),
    )
    this.ensure(height + 4)
    const top = this.y
    drawParagraph(this.page, label, { x: MARGIN, y: top - 8, width, font: bold, size: 8, color: C.muted, dir: 'rtl', align: 'right' })
    drawParagraph(this.page, value, { x: MARGIN, y: top - 20, width, font, size: 10, color: C.ink, dir: 'rtl', align: 'right' })
    return height + 6
  }

  drawCover() {
    const contract = this.contract
    const bandH = 104
    this.rect(MARGIN, TOP, CONTENT_W, bandH, { fill: C.ink, radius: 14 })
    this.rect(MARGIN + CONTENT_W - 6, TOP - 16, 3, bandH - 32, { fill: C.brass, radius: 1.5 })

    drawParagraph(this.page, 'منصة فاحص', {
      x: MARGIN + 20, y: TOP - 34, width: CONTENT_W - 40, font: this.fonts.bold, size: 15, color: C.white, dir: 'rtl', align: 'right',
    })
    drawParagraph(this.page, 'فحص السيارات المستعملة · المملكة العربية السعودية', {
      x: MARGIN + 20, y: TOP - 52, width: CONTENT_W - 40, font: this.fonts.regular, size: 9, color: C.paper2, dir: 'rtl', align: 'right',
    })
    drawParagraph(this.page, contractTypeLabels[contract.contractType], {
      x: MARGIN + 20, y: TOP - 82, width: CONTENT_W - 40, font: this.fonts.bold, size: 19, color: C.white, dir: 'rtl', align: 'right',
    })
    drawParagraph(this.page, contract.contractNumber, {
      x: MARGIN + 20, y: TOP - 80, width: CONTENT_W - 40, font: this.fonts.bold, size: 10, color: C.brass, dir: 'ltr', align: 'left',
    })

    this.y = TOP - bandH - 16
    this.paragraph(
      'أُبرم هذا العقد بين الطرفين المذكورين أدناه وفق الأحكام والبنود الواردة فيه، ويُعد توقيع الطرفين عليه إقرارًا بالاطلاع والموافقة.',
      { size: 9.5, color: C.muted, gap: 8 },
    )
  }

  drawParties() {
    const contract = this.contract
    const colW = (CONTENT_W - 14) / 2
    const leftX = MARGIN
    const rightX = MARGIN + colW + 14

    const party = (x: number, title: string, rows: [string, string][]) => {
      const lines = rows.map(([label, value]) => ({ label, value }))
      const height = 34 + lines.reduce((sum, row) => sum + 24, 0) + 8
      return { x, title, lines, height }
    }

    const first = party(rightX, 'الطرف الأول (المنصة)', [
      ['الاسم', 'منصة فاحص — إدارة المنصة'],
      ['الصفة', 'ممثل المنصة المخوّل'],
      ['المدينة', 'المنطقة الشرقية، المملكة العربية السعودية'],
    ])
    const secondRows: [string, string][] = [['الاسم', contract.inspectorName]]
    if (contract.nationalId) secondRows.push(['الهوية', contract.nationalId])
    if (contract.phone) secondRows.push(['الجوال', contract.phone])
    if (contract.email) secondRows.push(['البريد', contract.email])
    if (contract.city) secondRows.push(['المدينة', contract.city])
    const second = party(leftX, 'الطرف الثاني (الفاحص)', secondRows)

    const boxH = Math.max(first.height, second.height)
    this.ensure(boxH + 8)
    const top = this.y

    for (const item of [first, second]) {
      this.rect(item.x, top, colW, boxH, { fill: C.paper, border: C.line, radius: 10 })
      drawParagraph(this.page, item.title, {
        x: item.x + 10, y: top - 20, width: colW - 20, font: this.fonts.bold, size: 10, color: C.brassDeep, dir: 'rtl', align: 'right',
      })
      let rowTop = top - 30
      for (const row of item.lines) {
        drawParagraph(this.page, row.label, {
          x: item.x + 10, y: rowTop - 8, width: colW - 20, font: this.fonts.regular, size: 7.5, color: C.muted, dir: 'rtl', align: 'right',
        })
        drawParagraph(this.page, row.value, {
          x: item.x + 10, y: rowTop - 20, width: colW - 20, font: this.fonts.bold, size: 9.5, color: C.ink, dir: /^[A-Za-z0-9@.+-]+$/.test(row.value) ? 'ltr' : 'rtl', align: /^[A-Za-z0-9@.+-]+$/.test(row.value) ? 'left' : 'right',
        })
        rowTop -= 24
      }
    }
    this.y = top - boxH - 12
  }

  drawTerms() {
    const contract = this.contract
    const cells: [string, string][] = [
      ['نوع العقد', contractTypeLabels[contract.contractType]],
      ['مدة العقد', contractTermText(contract.startDate, contract.endDate)],
      ['الأتعاب', feeSummary(contract.feeModel, contract.feeAmount, contract.feePercent)],
      ['مدن التغطية', contract.cities.length ? contract.cities.join('، ') : contract.city || '—'],
    ]
    const colW = (CONTENT_W - 10) / 2
    const rowH = 46
    const totalH = rowH * 2 + 10
    this.ensure(totalH + 8)
    const top = this.y
    cells.forEach(([label, value], index) => {
      const col = index % 2
      const row = Math.floor(index / 2)
      const x = col === 0 ? MARGIN + colW + 10 : MARGIN
      const cellTop = top - row * (rowH + 10)
      this.rect(x, cellTop, colW, rowH, { fill: C.white, border: C.line, radius: 9 })
      drawParagraph(this.page, label, {
        x: x + 10, y: cellTop - 16, width: colW - 20, font: this.fonts.regular, size: 8, color: C.muted, dir: 'rtl', align: 'right',
      })
      drawParagraph(this.page, value, {
        x: x + 10, y: cellTop - 34, width: colW - 20, font: this.fonts.bold, size: 10, color: C.ink, dir: 'rtl', align: 'right',
      })
    })
    this.y = top - totalH - 8
  }

  drawClauses() {
    const contract = this.contract
    this.heading('البنود')
    contract.clauses.forEach((clause, index) => {
      const title = `${index + 1}. ${clause.title}`
      const titleH = paragraphHeight(title, this.fonts.bold, 10.5, CONTENT_W, 'rtl')
      const bodyH = paragraphHeight(clause.body, this.fonts.regular, 9.5, CONTENT_W, 'rtl')
      this.ensure(titleH + bodyH + 14)
      this.paragraph(title, { size: 10.5, bold: true, color: C.ink, gap: 2 })
      this.paragraph(clause.body, { size: 9.5, color: C.inkSoft, gap: 10 })
    })
  }

  drawScope() {
    const contract = this.contract
    if (!contract.scope) return
    this.heading('نطاق العمل')
    this.rect(MARGIN, this.y, CONTENT_W, 10, { fill: C.paper2, radius: 4 })
    this.y -= 4
    this.paragraph(contract.scope, { size: 9.5, color: C.inkSoft, gap: 8 })
  }

  drawSignatures() {
    const contract = this.contract
    const colW = (CONTENT_W - 14) / 2
    const boxH = 128
    this.ensure(boxH + 16)
    const top = this.y - 4

    const block = (x: number, title: string, name: string, signed: boolean) => {
      this.rect(x, top, colW, boxH, { fill: C.white, border: C.line, radius: 10 })
      drawParagraph(this.page, title, {
        x: x + 12, y: top - 20, width: colW - 24, font: this.fonts.bold, size: 10, color: C.ink, dir: 'rtl', align: 'right',
      })
      const lines: [string, string][] = [
        ['الاسم', name || '—'],
        ['التوقيع', signed ? 'موقّع إلكترونيًّا' : ''],
        ['التاريخ', signed && contract.signedAt ? contract.signedAt.slice(0, 10) : ''],
      ]
      let rowTop = top - 40
      for (const [label, value] of lines) {
        drawParagraph(this.page, `${label}:`, {
          x: x + 12, y: rowTop, width: 52, font: this.fonts.regular, size: 8.5, color: C.muted, dir: 'rtl', align: 'right',
        })
        if (value) {
          drawParagraph(this.page, value, {
            x: x + 66, y: rowTop, width: colW - 78, font: this.fonts.bold, size: 9.5, color: signed && label === 'التوقيع' ? rgb(0.078, 0.42, 0.29) : C.ink, dir: 'rtl', align: 'right',
          })
        } else {
          this.page.drawLine({ start: { x: x + 12, y: rowTop - 3 }, end: { x: x + colW - 12, y: rowTop - 3 }, thickness: 0.6, color: C.line2 })
        }
        rowTop -= 26
      }
    }

    block(MARGIN + colW + 14, 'الطرف الأول — منصة فاحص', '', false)
    block(MARGIN, `الطرف الثاني — ${contract.inspectorName}`, contract.signedByName || contract.inspectorName, Boolean(contract.signedAt))
    this.y = top - boxH
  }

  drawFooters() {
    this.pages.forEach((page, index) => {
      page.drawLine({ start: { x: MARGIN, y: 40 }, end: { x: PAGE_W - MARGIN, y: 40 }, thickness: 0.6, color: C.line })
      drawParagraph(page, `منصة فاحص · عقد إلكتروني · ${this.contract.contractNumber}`, {
        x: MARGIN, y: 26, width: CONTENT_W - 60, font: this.fonts.regular, size: 8, color: C.soft, dir: 'rtl', align: 'right',
      })
      drawParagraph(page, `${index + 1} / ${this.pages.length}`, {
        x: PAGE_W - MARGIN - 50, y: 26, width: 50, font: this.fonts.regular, size: 8, color: C.soft, dir: 'ltr', align: 'left',
      })
    })
  }
}

export async function buildContractPdf(contract: ContractRecord): Promise<Uint8Array> {
  const fontBytes = await loadFontBytes()
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const [regular, bold] = await Promise.all([
    pdf.embedFont(fontBytes.regular, { subset: true }),
    pdf.embedFont(fontBytes.bold, { subset: true }),
  ])

  const builder = new ContractPdfBuilder(pdf, { regular, bold }, contract)
  builder.drawCover()
  builder.drawParties()
  builder.drawTerms()
  builder.drawScope()
  builder.drawClauses()
  builder.drawSignatures()
  builder.drawFooters()

  pdf.setTitle(`Fahes contract ${contract.contractNumber}`)
  pdf.setAuthor('Fahes')
  pdf.setSubject('Inspector contract')
  pdf.setCreationDate(new Date())
  return pdf.save()
}
