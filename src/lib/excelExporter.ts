import ExcelJS from 'exceljs'
import {
  A4_LAYOUT,
  COLUMNS,
  PHOTO_COL_WIDTH_MM,
  PHOTO_SLOT_ASPECT,
  formatPageNumber,
} from '../constants/layout'
import type { PageNumberStyle, ReportPage } from '../types/report'
import { getPhotoBlob } from './db'
import { preparePhotoForExport } from './imageProcessor'

// Approximate Excel conversion factors at 96 DPI (1mm ≈ 3.7795px, 1pt ≈ 1.3333px)
const MM_TO_PX = 96 / 25.4
const MM_TO_PT = 72 / 25.4

// Excel column width units are approx (px - 5) / 7 for Calibri 11pt
function mmToExcelColWidth(mm: number): number {
  const px = mm * MM_TO_PX
  return Math.max(2, Number(((px - 5) / 7).toFixed(2)))
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

export async function generateReportExcel(
  pages: ReportPage[],
  pageNumberStyle: PageNumberStyle,
  onProgress?: (current: number, total: number, detail: string) => void,
): Promise<Blob> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Council Photo Report Generator'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet('Laporan Gambar', {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: A4_LAYOUT.marginLeftMm / 25.4,
        right: A4_LAYOUT.marginRightMm / 25.4,
        top: A4_LAYOUT.marginTopMm / 25.4,
        bottom: A4_LAYOUT.marginBottomMm / 25.4,
        header: 0.2,
        footer: 0.2,
      },
    },
  })

  // Column A = 20mm ("Lokasi:" label), B = Sebelum, C = 6mm gap, D = Semasa, E = 6mm gap, F = Selepas
  const colWidthsMm = [
    A4_LAYOUT.labelColWidthMm,
    PHOTO_COL_WIDTH_MM,
    A4_LAYOUT.photoColGapMm,
    PHOTO_COL_WIDTH_MM,
    A4_LAYOUT.photoColGapMm,
    PHOTO_COL_WIDTH_MM,
  ]

  sheet.columns = colWidthsMm.map((mm) => ({
    width: mmToExcelColWidth(mm),
  }))

  const slotWidthPx = PHOTO_COL_WIDTH_MM * MM_TO_PX
  const slotHeightPx = A4_LAYOUT.photoSlotHeightMm * MM_TO_PX
  const photoRowHeightPt = Number((A4_LAYOUT.photoSlotHeightMm * MM_TO_PT).toFixed(1))

  const baseFont = { name: 'Calibri Light', size: 11, color: { argb: 'FF000000' } }
  const totalPages = pages.length
  const ROWS_PER_PAGE = 9

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const reportPage = pages[pIdx]
    onProgress?.(pIdx + 1, totalPages, `正在生成第 ${pIdx + 1} / ${totalPages} 页 Excel...`)

    const baseRow = pIdx * ROWS_PER_PAGE + 1

    // Row +0: Syarikat
    const rSyarikat = sheet.getRow(baseRow)
    rSyarikat.height = 17
    sheet.mergeCells(baseRow, 1, baseRow, 6)
    const syarikatCell = rSyarikat.getCell(1)
    syarikatCell.value = `Syarikat: ${reportPage.syarikat.trim()}`
    syarikatCell.font = { ...baseFont }
    syarikatCell.alignment = { vertical: 'middle', horizontal: 'left' }

    // Row +1: Blank ~5mm row
    const rBlank = sheet.getRow(baseRow + 1)
    rBlank.height = 14

    // Row +2: Lokasi label in Col A (20mm), Lokasi value starting at Col B (aligned with Sebelum)
    const rLokasi = sheet.getRow(baseRow + 2)
    rLokasi.height = 19
    const lokasiLabelCell = rLokasi.getCell(1)
    lokasiLabelCell.value = 'Lokasi:'
    lokasiLabelCell.font = { ...baseFont }
    lokasiLabelCell.alignment = { vertical: 'middle', horizontal: 'left' }

    sheet.mergeCells(baseRow + 2, 2, baseRow + 2, 6)
    const lokasiValCell = rLokasi.getCell(2)
    lokasiValCell.value = reportPage.lokasi.trim()
    lokasiValCell.font = { ...baseFont, bold: true, underline: true }
    lokasiValCell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }

    // Row +3: Spacer before column headers
    sheet.getRow(baseRow + 3).height = 10

    // Row +4: Sebelum / Semasa / Selepas headers
    const rHeaders = sheet.getRow(baseRow + 4)
    rHeaders.height = 18
    const excelColByIndex = [2, 4, 6] // 1-based Excel columns B, D, F
    for (const col of COLUMNS) {
      const cell = rHeaders.getCell(excelColByIndex[col.colIndex])
      cell.value = col.label
      cell.font = { ...baseFont, underline: true }
      cell.alignment = { vertical: 'middle', horizontal: 'center' }
    }

    // Row +5: Photo Row 1
    const photoRow1Num = baseRow + 5
    sheet.getRow(photoRow1Num).height = photoRowHeightPt

    // Row +6: Gap between photo rows (~6mm)
    sheet.getRow(baseRow + 6).height = 17

    // Row +7: Photo Row 2
    const photoRow2Num = baseRow + 7
    sheet.getRow(photoRow2Num).height = photoRowHeightPt

    // Embed 6 photos with aspect-preserving contain/cover placement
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
      const imageId = workbook.addImage({
        base64: `data:image/jpeg;base64,${uint8ToBase64(prepared.bytes)}`,
        extension: 'jpeg',
      })

      const rowGroup = Math.floor(slotIdx / 3) // 0 or 1
      const colGroup = slotIdx % 3 // 0, 1, 2
      const excelColZeroBased = [1, 3, 5][colGroup] // B=1, D=3, F=5
      const excelRowZeroBased = (rowGroup === 0 ? photoRow1Num : photoRow2Num) - 1

      let drawW = slotWidthPx
      let drawH = slotHeightPx

      if (slot.fit === 'contain') {
        const imgAspect = prepared.width / prepared.height
        if (imgAspect > PHOTO_SLOT_ASPECT) {
          drawW = slotWidthPx
          drawH = slotWidthPx / imgAspect
        } else {
          drawH = slotHeightPx
          drawW = slotHeightPx * imgAspect
        }
      }

      const offsetColFrac = Math.max(0, (slotWidthPx - drawW) / 2 / slotWidthPx)
      const offsetRowFrac = Math.max(0, (slotHeightPx - drawH) / 2 / slotHeightPx)

      sheet.addImage(imageId, {
        tl: {
          col: excelColZeroBased + offsetColFrac,
          row: excelRowZeroBased + offsetRowFrac,
        },
        ext: {
          width: Math.round(drawW),
          height: Math.round(drawH),
        },
        editAs: 'oneCell',
      })
    }

    // Row +8: Footer page number
    const rFooter = sheet.getRow(baseRow + 8)
    rFooter.height = 18
    const pageNumText = formatPageNumber(pageNumberStyle, pIdx + 1, totalPages)
    if (pageNumText) {
      const footerCell = rFooter.getCell(6)
      footerCell.value = pageNumText
      footerCell.font = { name: 'Calibri Light', size: 9.5, color: { argb: 'FF000000' } }
      footerCell.alignment = { vertical: 'bottom', horizontal: 'right' }
    }

    // Explicit page break between pages so Excel prints 1:1 matching PDF
    if (pIdx < totalPages - 1) {
      rFooter.addPageBreak()
    }

    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  const outBuffer = await workbook.xlsx.writeBuffer()
  return new Blob([outBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
