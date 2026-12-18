import type { PDFFont, PDFPage, RGB } from 'pdf-lib'

/**
 * Arabic-aware text layout for pdf-lib.
 *
 * pdf-lib shapes text through fontkit, which returns shaped Arabic glyphs in
 * visual (left-to-right) order for a single RTL run — but it has no bidi, so
 * numbers and Latin words inside an Arabic line come out reversed. We split
 * each paragraph into RTL and LTR runs ourselves, wrap by word, and draw the
 * runs in visual order while each run is still shaped by fontkit.
 */

/** Arabic letters, marks and presentation forms — digits are deliberately excluded. */
const RTL_CHAR = /[\u0621-\u065F\u066E-\u06D5\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/
const ARABIC_PUNCT = /[،؛؟٪]/
const LTR_CHAR = /[A-Za-z0-9\u0660-\u0669\u06F0-\u06F9\u00C0-\u024F]/
const HAS_RTL = /[\u0621-\u065F\u066E-\u06D5\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/

export type TextDirection = 'auto' | 'rtl' | 'ltr'
export type TextAlign = 'start' | 'center' | 'end' | 'left' | 'right'

type Run = { text: string; rtl: boolean; width: number }
type Chunk = { runs: Run[]; width: number }
export type ParagraphLine = { chunks: Chunk[]; width: number; rtl: boolean }

function isRtlChar(ch: string) {
  return RTL_CHAR.test(ch) || ARABIC_PUNCT.test(ch)
}

function splitChunk(chunk: string, font: PDFFont, size: number): Chunk {
  const hasRtl = isRtlChar(chunk) || [...chunk].some(isRtlChar)
  const hasLtr = [...chunk].some((ch) => LTR_CHAR.test(ch))
  if (!hasRtl) {
    return { runs: [{ text: chunk, rtl: false, width: font.widthOfTextAtSize(chunk, size) }], width: font.widthOfTextAtSize(chunk, size) }
  }
  if (!hasLtr) {
    return { runs: [{ text: chunk, rtl: true, width: font.widthOfTextAtSize(chunk, size) }], width: font.widthOfTextAtSize(chunk, size) }
  }
  // Mixed chunk (e.g. «V6» beside an Arabic comma): split into directional runs.
  const runs: Run[] = []
  let current = ''
  let currentRtl: boolean | null = null
  const flush = () => {
    if (!current) return
    runs.push({ text: current, rtl: currentRtl === true, width: font.widthOfTextAtSize(current, size) })
    current = ''
  }
  for (const ch of chunk) {
    let rtl: boolean
    if (isRtlChar(ch)) rtl = true
    else if (LTR_CHAR.test(ch)) rtl = false
    else rtl = currentRtl ?? true
    if (currentRtl === null) {
      currentRtl = rtl
      current = ch
    } else if (rtl === currentRtl) {
      current += ch
    } else {
      flush()
      currentRtl = rtl
      current = ch
    }
  }
  flush()
  return { runs, width: runs.reduce((sum, run) => sum + run.width, 0) }
}

/** Wraps one paragraph into lines of positioned chunks. Never returns an empty list. */
export function wrapParagraph(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  dir: TextDirection = 'auto',
): ParagraphLine[] {
  const space = font.widthOfTextAtSize(' ', size)
  const lines: ParagraphLine[] = []
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const para = raw.replace(/\s+/g, ' ').trim()
    const rtl = dir === 'rtl' ? true : dir === 'ltr' ? false : HAS_RTL.test(para)
    if (!para) {
      lines.push({ chunks: [], width: 0, rtl })
      continue
    }
    const words = para.split(' ').filter(Boolean)
    const chunks = words.map((word) => splitChunk(word, font, size))
    let line: Chunk[] = []
    let lineWidth = 0
    for (const chunk of chunks) {
      const addition = line.length > 0 ? space + chunk.width : chunk.width
      if (line.length > 0 && lineWidth + addition > maxWidth) {
        lines.push({ chunks: line, width: lineWidth, rtl })
        line = [chunk]
        lineWidth = chunk.width
      } else {
        line.push(chunk)
        lineWidth += addition
      }
    }
    if (line.length > 0) lines.push({ chunks: line, width: lineWidth, rtl })
  }
  return lines.length > 0 ? lines : [{ chunks: [], width: 0, rtl: dir !== 'ltr' }]
}

export type ParagraphOptions = {
  /** Left edge of the text box. */
  x: number
  /** Baseline of the first line (PDF coordinates, origin bottom-left). */
  y: number
  width: number
  font: PDFFont
  size: number
  color: RGB
  lineHeight?: number
  align?: TextAlign
  dir?: TextDirection
}

export function lineHeightFor(size: number) {
  return Math.round(size * 1.72 * 100) / 100
}

/** Draws a paragraph and returns the baseline y for the next block. */
export function drawParagraph(page: PDFPage, text: string, options: ParagraphOptions): number {
  const { x, y, width, font, size, color, dir = 'auto' } = options
  const lineHeight = options.lineHeight ?? lineHeightFor(size)
  const space = font.widthOfTextAtSize(' ', size)
  const lines = wrapParagraph(text, font, size, width, dir)
  let baseline = y

  for (const line of lines) {
    if (line.chunks.length === 0) {
      baseline -= lineHeight
      continue
    }
    const align = options.align ?? (line.rtl ? 'end' : 'start')
    let cursor: number
    if (align === 'center') cursor = x + (width - line.width) / 2
    else if (align === 'right') cursor = x + width - line.width
    else if (align === 'left') cursor = x
    else if (align === 'start') cursor = line.rtl ? x + width - line.width : x
    else cursor = line.rtl ? x : x + width - line.width

    if (line.rtl) {
      // Visual left-to-right order is the reverse of the logical word order.
      for (let index = line.chunks.length - 1; index >= 0; index -= 1) {
        const chunk = line.chunks[index]
        const runs = chunk.runs.length > 1 ? [...chunk.runs].reverse() : chunk.runs
        for (const run of runs) {
          page.drawText(run.text, { x: cursor, y: baseline, size, font, color })
          cursor += run.width
        }
        if (index > 0) cursor += space
      }
    } else {
      for (let index = 0; index < line.chunks.length; index += 1) {
        const chunk = line.chunks[index]
        for (const run of chunk.runs) {
          page.drawText(run.text, { x: cursor, y: baseline, size, font, color })
          cursor += run.width
        }
        if (index < line.chunks.length - 1) cursor += space
      }
    }
    baseline -= lineHeight
  }
  return baseline
}

/** Height a paragraph will occupy, used for page-break decisions. */
export function paragraphHeight(
  text: string,
  font: PDFFont,
  size: number,
  width: number,
  dir: TextDirection = 'auto',
  lineHeight = lineHeightFor(size),
) {
  return wrapParagraph(text, font, size, width, dir).length * lineHeight
}

/** Width of the longest wrapped line — for pills and single-line labels. */
export function measureText(
  text: string,
  font: PDFFont,
  size: number,
  dir: TextDirection = 'auto',
) {
  return wrapParagraph(text, font, size, 100000, dir).reduce((max, line) => Math.max(max, line.width), 0)
}

/** Draws one line without wrapping, aligned to `x` as left edge. */
export function drawLine(
  page: PDFPage,
  text: string,
  options: Omit<ParagraphOptions, 'width' | 'align'> & { align?: TextAlign },
) {
  const width = Math.max(measureText(text, options.font, options.size, options.dir), 1)
  return drawParagraph(page, text, { ...options, width, align: options.align ?? 'left' })
}
