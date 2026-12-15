import type { ColumnKey, PageNumberStyle } from '../types/report'

/**
 * Single source of truth for A4 Landscape (297mm x 210mm) Council Report geometry.
 * Shared across the WYSIWYG A4 preview, pdf-lib generator, and ExcelJS generator.
 */
export const A4_LAYOUT = {
  pageWidthMm: 297,
  pageHeightMm: 210,

  marginLeftMm: 12,
  marginRightMm: 12,
  marginTopMm: 11,
  marginBottomMm: 10,

  /** Fixed 20mm left column for "Lokasi:" label; Lokasi value & Col 1 photo align at contentLeft + 20mm */
  labelColWidthMm: 20,

  /** Row vertical positions from top edge (mm) */
  syarikatTopMm: 11,
  syarikatHeightMm: 5,
  blankGapMm: 5,
  lokasiTopMm: 21,
  lokasiHeightMm: 6,

  colHeaderTopMm: 30.5,
  colHeaderHeightMm: 5.5,

  photoRow1TopMm: 38.5,
  photoRowGapMm: 6,
  photoSlotHeightMm: 75,
  photoColGapMm: 6,

  footerBaselineFromTopMm: 202.5,

  bodyFontPt: 11,
  footerFontPt: 9.5,
} as const

export const APP_VERSION = 'v1.1'

/** Exact ISO A4 Landscape dimensions in PDF points (297mm × 210mm, NOT US Letter) */
export const ISO_A4_LANDSCAPE_WIDTH_PT = 841.89
export const ISO_A4_LANDSCAPE_HEIGHT_PT = 595.28

export const PHOTO_GRID_LEFT_MM = A4_LAYOUT.marginLeftMm + A4_LAYOUT.labelColWidthMm // 32mm
export const CONTENT_RIGHT_MM = A4_LAYOUT.pageWidthMm - A4_LAYOUT.marginRightMm // 285mm
export const PHOTO_GRID_WIDTH_MM = CONTENT_RIGHT_MM - PHOTO_GRID_LEFT_MM // 253mm
export const PHOTO_COL_WIDTH_MM = (PHOTO_GRID_WIDTH_MM - A4_LAYOUT.photoColGapMm * 2) / 3 // 80.3333mm
export const PHOTO_ROW2_TOP_MM = A4_LAYOUT.photoRow1TopMm + A4_LAYOUT.photoSlotHeightMm + A4_LAYOUT.photoRowGapMm // 119.5mm
export const PHOTO_SLOT_ASPECT = PHOTO_COL_WIDTH_MM / A4_LAYOUT.photoSlotHeightMm

export const COLUMNS: Array<{ key: ColumnKey; label: string; colIndex: 0 | 1 | 2 }> = [
  { key: 'sebelum', label: 'Sebelum', colIndex: 0 },
  { key: 'semasa', label: 'Semasa', colIndex: 1 },
  { key: 'selepas', label: 'Selepas', colIndex: 2 },
]

export const DEFAULT_COMPANY_NAME = 'ABC Enterprise'

export const PAGE_NUMBER_OPTIONS: Array<{ value: PageNumberStyle; label: string; example: string }> = [
  { value: 'en', label: 'Page 1 of N', example: 'Page 1 of 3' },
  { value: 'ms', label: 'Muka Surat 1 / N', example: 'Muka Surat 1 / 3' },
  { value: 'numeric', label: '1 / N', example: '1 / 3' },
  { value: 'none', label: '不显示', example: '隐藏页码' },
]

export function formatPageNumber(style: PageNumberStyle, pageNum: number, totalPages: number): string {
  switch (style) {
    case 'en':
      return `Page ${pageNum} of ${totalPages}`
    case 'ms':
      return `Muka Surat ${pageNum} / ${totalPages}`
    case 'numeric':
      return `${pageNum} / ${totalPages}`
    case 'none':
      return ''
  }
}

export function getSlotCoordsMm(slotIndex: number): { x: number; y: number; w: number; h: number } {
  const row = Math.floor(slotIndex / 3) // 0 or 1
  const col = slotIndex % 3 // 0, 1, or 2
  const x = PHOTO_GRID_LEFT_MM + col * (PHOTO_COL_WIDTH_MM + A4_LAYOUT.photoColGapMm)
  const y = row === 0 ? A4_LAYOUT.photoRow1TopMm : PHOTO_ROW2_TOP_MM
  return {
    x,
    y,
    w: PHOTO_COL_WIDTH_MM,
    h: A4_LAYOUT.photoSlotHeightMm,
  }
}

export function getSlotLabel(slotIndex: number): { rowNum: number; colLabel: string; colKey: ColumnKey } {
  const rowNum = Math.floor(slotIndex / 3) + 1
  const col = COLUMNS[slotIndex % 3]
  return { rowNum, colLabel: col.label, colKey: col.key }
}

/** Convert millimeters to PDF points (72 pt / 25.4 mm) */
export function mmToPt(mm: number): number {
  return (mm * 72) / 25.4
}
