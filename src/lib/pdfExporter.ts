import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, type PDFFont, rgb } from 'pdf-lib'
import {
  A4_LAYOUT,
  COLUMNS,
  CONTENT_RIGHT_MM,
  PHOTO_COL_WIDTH_MM,
  PHOTO_GRID_LEFT_MM,
  PHOTO_GRID_WIDTH_MM,
  PHOTO_SLOT_ASPECT,
  formatPageNumber,
  getSlotCoordsMm,
  mmToPt,
} from '../constants/layout'
import type { PageNumberStyle, ReportPage } from '../types/report'
import { getPhotoBlob } from './db'
import { loadExportFonts } from './fontLoader'
import { preparePhotoForExport } from './imageProcessor'

/**
 * Ensures text only contains glyphs supported by the embedded TTF font so pdf-lib
 * never throws an encoding crash on unexpected characters (e.g. emoji).
 */
function sanitizeTextForFont(font: PDFFont, text: string): string {
  if (!text) return ''
  try {
    font.encodeText(text)
    return text
  } catch {
    let safe = ''
    for (const ch of text) {
      try {
        font.encodeText(ch)
        safe += ch
      } catch {
        safe += ' '
      }
    }
    return safe
  }
}

/**
 * Wraps text into lines within maxWidthPt without breaking words unnecessarily.
 */
function wrapTextToWidth(font: PDFFont, text: string, fontSizePt: number, maxWidthPt: number): string[] {
  const clean = sanitizeTextForFont(font, text).trim()
  if (!clean) return []

  if (font.widthOfTextAtSize(clean, fontSizePt) <= maxWidthPt) {
    return [clean]
  }

  const words = clean.split(/\s+/)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, fontSizePt) <= maxWidthPt) {
      current = candidate
    } else {
      if (current) {
        lines.push(current)
        current = word
      } else {
        // Hard-break a single extra-long token
        let slice = ''
        for (const ch of word) {
          if (font.widthOfTextAtSize(slice + ch, fontSizePt) > maxWidthPt && slice) {
            lines.push(slice)
            slice = ch
          } else {
            slice += ch
          }
        }
        current = slice
      }
    }
  }
  if (current) lines.push(current)
  return lines.slice(0, 2) // Keep header compact to avoid overlapping column titles
}

export async function generateReportPdf(
  pages: ReportPage[],
  pageNumberStyle: PageNumberStyle,
  onProgress?: (current: number, total: number, detail: string) => void,
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.registerFontkit(fontkit)

  const fonts = await loadExportFonts()
  const regularFont = await pdfDoc.embedFont(fonts.regularBytes, { subset: true })
  const boldFont = await pdfDoc.embedFont(fonts.boldBytes, { subset: true })

  const pageWidthPt = mmToPt(A4_LAYOUT.pageWidthMm)
  const pageHeightPt = mmToPt(A4_LAYOUT.pageHeightMm)
  const bodySize = A4_LAYOUT.bodyFontPt
  const footerSize = A4_LAYOUT.footerFontPt
  const black = rgb(0, 0, 0)

  const baselineFromTopPt = (topMm: number, fontSizePt: number) =>
    pageHeightPt - mmToPt(topMm) - fontSizePt * 0.82

  const totalPages = pages.length

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const reportPage = pages[pIdx]
    onProgress?.(pIdx + 1, totalPages, `正在排版第 ${pIdx + 1} / ${totalPages} 页 PDF...`)

    const pdfPage = pdfDoc.addPage([pageWidthPt, pageHeightPt])

    // 1. Row 1: "Syarikat: <company>" (11pt Regular, no underline)
    const syarikatText = sanitizeTextForFont(
      regularFont,
      `Syarikat: ${reportPage.syarikat.trim()}`,
    )
    pdfPage.drawText(syarikatText, {
      x: mmToPt(A4_LAYOUT.marginLeftMm),
      y: baselineFromTopPt(A4_LAYOUT.syarikatTopMm, bodySize),
      size: bodySize,
      font: regularFont,
      color: black,
    })

    // 2. Row 2: Blank 5mm row (implicit spacing between syarikatTopMm and lokasiTopMm)

    // 3. Row 3: "Lokasi:" in left 20mm column (11pt Regular) + location aligned at PHOTO_GRID_LEFT_MM (11pt Bold + Underline)
    const lokasiLabelY = baselineFromTopPt(A4_LAYOUT.lokasiTopMm, bodySize)
    pdfPage.drawText('Lokasi:', {
      x: mmToPt(A4_LAYOUT.marginLeftMm),
      y: lokasiLabelY,
      size: bodySize,
      font: regularFont,
      color: black,
    })

    const lokasiX = mmToPt(PHOTO_GRID_LEFT_MM)
    const maxLokasiWidthPt = mmToPt(PHOTO_GRID_WIDTH_MM)
    const lokasiLines = wrapTextToWidth(boldFont, reportPage.lokasi, bodySize, maxLokasiWidthPt)

    lokasiLines.forEach((line, lineIdx) => {
      const lineY = lokasiLabelY - lineIdx * (bodySize * 1.25)
      pdfPage.drawText(line, {
        x: lokasiX,
        y: lineY,
        size: bodySize,
        font: boldFont,
        color: black,
      })
      const lineW = boldFont.widthOfTextAtSize(line, bodySize)
      pdfPage.drawLine({
        start: { x: lokasiX, y: lineY - 1.7 },
        end: { x: lokasiX + lineW, y: lineY - 1.7 },
        thickness: 0.85,
        color: black,
      })
    })

    // 4. Column Headers: Sebelum, Semasa, Selepas (centered, 11pt Regular + Underline)
    const colHeaderY = baselineFromTopPt(A4_LAYOUT.colHeaderTopMm, bodySize)
    for (const col of COLUMNS) {
      const colLeftMm =
        PHOTO_GRID_LEFT_MM + col.colIndex * (PHOTO_COL_WIDTH_MM + A4_LAYOUT.photoColGapMm)
      const colCenterX = mmToPt(colLeftMm + PHOTO_COL_WIDTH_MM / 2)
      const textW = regularFont.widthOfTextAtSize(col.label, bodySize)
      const startX = colCenterX - textW / 2

      pdfPage.drawText(col.label, {
        x: startX,
        y: colHeaderY,
        size: bodySize,
        font: regularFont,
        color: black,
      })
      pdfPage.drawLine({
        start: { x: startX, y: colHeaderY - 1.6 },
        end: { x: startX + textW, y: colHeaderY - 1.6 },
        thickness: 0.65,
        color: black,
      })
    }

    // 5. Photo Slots (2 rows x 3 cols = 6 slots)
    for (let slotIdx = 0; slotIdx < 6; slotIdx++) {
      const slot = reportPage.slots[slotIdx]
      if (!slot) continue

      const stored = await getPhotoBlob(slot.id)
      if (!stored?.blob) continue

      const prepared = await preparePhotoForExport(
        stored.blob,
        slot.rotation,
        slot.fit,
        PHOTO_SLOT_ASPECT,
      )
      const embeddedImg = await pdfDoc.embedJpg(prepared.bytes)

      const coords = getSlotCoordsMm(slotIdx)
      const boxX = mmToPt(coords.x)
      const boxY = pageHeightPt - mmToPt(coords.y + coords.h)
      const boxW = mmToPt(coords.w)
      const boxH = mmToPt(coords.h)

      let drawX = boxX
      let drawY = boxY
      let drawW = boxW
      let drawH = boxH

      if (slot.fit === 'contain') {
        const imgAspect = prepared.width / prepared.height
        const boxAspect = boxW / boxH
        if (imgAspect > boxAspect) {
          drawW = boxW
          drawH = boxW / imgAspect
          drawX = boxX
          drawY = boxY + (boxH - drawH) / 2
        } else {
          drawH = boxH
          drawW = boxH * imgAspect
          drawX = boxX + (boxW - drawW) / 2
          drawY = boxY
        }
      }

      pdfPage.drawImage(embeddedImg, {
        x: drawX,
        y: drawY,
        width: drawW,
        height: drawH,
      })
    }

    // 6. Page Number (bottom-right, 9.5pt Regular)
    const pageNumText = formatPageNumber(pageNumberStyle, pIdx + 1, totalPages)
    if (pageNumText) {
      const numW = regularFont.widthOfTextAtSize(pageNumText, footerSize)
      pdfPage.drawText(pageNumText, {
        x: mmToPt(CONTENT_RIGHT_MM) - numW,
        y: pageHeightPt - mmToPt(A4_LAYOUT.footerBaselineFromTopMm),
        size: footerSize,
        font: regularFont,
        color: black,
      })
    }

    // Yield briefly between pages so mobile UI stays smooth during 20+ page exports
    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true })
  const buffer = pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength) as ArrayBuffer
  return new Blob([buffer], { type: 'application/pdf' })
}
