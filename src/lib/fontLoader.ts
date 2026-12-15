import type { PdfFontMode } from '../types/report'
import { getCustomFont } from './db'

const DEFAULT_REGULAR_FONT_URL = '/fonts/Carlito-Regular.ttf'
const DEFAULT_BOLD_FONT_URL = '/fonts/Carlito-Bold.ttf'
const PDF_FONT_MODE_STORAGE_KEY = 'council_report_pdf_font_mode_v1'

let cachedDefaultRegular: ArrayBuffer | null = null
let cachedDefaultBold: ArrayBuffer | null = null

export function loadPdfFontMode(): PdfFontMode {
  try {
    const saved = localStorage.getItem(PDF_FONT_MODE_STORAGE_KEY)
    return saved === 'standard' ? 'standard' : 'ttf'
  } catch {
    return 'ttf'
  }
}

export function savePdfFontMode(mode: PdfFontMode): void {
  try {
    localStorage.setItem(PDF_FONT_MODE_STORAGE_KEY, mode)
  } catch (err) {
    console.warn('保存 PDF 字体模式失败', err)
  }
}

/**
 * Validates that a font binary is an uncompressed TrueType/OpenType font (not WOFF/WOFF2/HTML)
 * to prevent iOS PDFKit missing-glyph bugs.
 */
export function validateTrueTypeFontBuffer(buf: ArrayBuffer, label = '字体文件'): void {
  if (buf.byteLength < 1024) {
    throw new Error(`${label}过小或已损坏`)
  }
  const header = new Uint8Array(buf, 0, 4)
  const hex = Array.from(header)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ')
  const ascii = String.fromCharCode(...header)

  if (ascii === 'wOFF' || ascii === 'wOF2') {
    throw new Error(`${label}是 WOFF/WOFF2 压缩网页字体，iOS 预览会丢字，请改用原始 .ttf 文件`)
  }

  const isTrueType = hex === '00 01 00 00' || ascii === 'true' || ascii === 'OTTO'
  if (!isTrueType) {
    throw new Error(`${label}不是有效的 TrueType (.ttf) 字体格式（文件头: ${hex}）`)
  }
}

async function fetchLocalFont(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`无法加载本地字体文件: ${url}`)
  }
  const buf = await res.arrayBuffer()
  validateTrueTypeFontBuffer(buf, url)
  return buf
}

export interface ExportFontBuffers {
  regularBytes: Uint8Array
  boldBytes: Uint8Array
  usingCustomRegular: boolean
  usingCustomBold: boolean
}

/**
 * Loads local TTF fonts for pdf-lib embedding.
 * Prioritizes user's custom TTF font stored in IndexedDB (e.g. calibril.ttf),
 * falling back to bundled offline Carlito-Regular.ttf and Carlito-Bold.ttf.
 */
export async function loadExportFonts(): Promise<ExportFontBuffers> {
  const [customRegular, customBold] = await Promise.all([
    getCustomFont('regular'),
    getCustomFont('bold'),
  ])

  let regularBuf: ArrayBuffer
  if (customRegular?.data) {
    regularBuf = customRegular.data
  } else {
    if (!cachedDefaultRegular) {
      cachedDefaultRegular = await fetchLocalFont(DEFAULT_REGULAR_FONT_URL)
    }
    regularBuf = cachedDefaultRegular
  }

  let boldBuf: ArrayBuffer
  if (customBold?.data) {
    boldBuf = customBold.data
  } else {
    if (!cachedDefaultBold) {
      cachedDefaultBold = await fetchLocalFont(DEFAULT_BOLD_FONT_URL)
    }
    boldBuf = cachedDefaultBold
  }

  return {
    regularBytes: new Uint8Array(regularBuf.slice(0)),
    boldBytes: new Uint8Array(boldBuf.slice(0)),
    usingCustomRegular: Boolean(customRegular?.data),
    usingCustomBold: Boolean(customBold?.data),
  }
}

/**
 * Registers any custom user-loaded TTF fonts with the browser's CSS FontFace API
 * so the WYSIWYG A4 preview reflects custom Calibri Light immediately.
 */
export async function syncCustomFontsToPreview(): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) return

  // Remove previously registered custom preview faces
  for (const face of Array.from(document.fonts)) {
    if (face.family === 'UserReportFont') {
      document.fonts.delete(face)
    }
  }

  const [customRegular, customBold] = await Promise.all([
    getCustomFont('regular'),
    getCustomFont('bold'),
  ])

  if (customRegular?.data) {
    try {
      const face = new FontFace('UserReportFont', customRegular.data.slice(0), {
        weight: '400',
        style: 'normal',
      })
      await face.load()
      document.fonts.add(face)
    } catch (err) {
      console.warn('自定义常规字体预览加载失败', err)
    }
  }

  if (customBold?.data) {
    try {
      const face = new FontFace('UserReportFont', customBold.data.slice(0), {
        weight: '700',
        style: 'normal',
      })
      await face.load()
      document.fonts.add(face)
    } catch (err) {
      console.warn('自定义粗体字体预览加载失败', err)
    }
  }
}
