export type ColumnKey = 'sebelum' | 'semasa' | 'selepas'

export type FitMode = 'contain' | 'cover'

export type RotationDeg = 0 | 90 | 180 | 270

export type PageNumberStyle = 'en' | 'ms' | 'numeric' | 'none'

export type PdfFontMode = 'ttf' | 'standard'

export interface PhotoSlot {
  id: string
  fit: FitMode
  rotation: RotationDeg
  width: number
  height: number
  fileName?: string
}

export type PageSlotsTuple = [
  PhotoSlot | null,
  PhotoSlot | null,
  PhotoSlot | null,
  PhotoSlot | null,
  PhotoSlot | null,
  PhotoSlot | null,
]

export interface ReportPage {
  id: string
  syarikat: string
  lokasi: string
  slots: PageSlotsTuple
}

export interface ReportDraft {
  pages: ReportPage[]
  pageNumberStyle: PageNumberStyle
  updatedAt: number
}

export interface CustomFontMeta {
  regularName: string | null
  boldName: string | null
}

export interface SwapSelection {
  pageIndex: number
  slotIndex: number
}

export interface ImportProgress {
  active: boolean
  current: number
  total: number
  label: string
}
