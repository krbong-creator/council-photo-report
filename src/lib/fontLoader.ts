import { getCustomFont } from './db'

const DEFAULT_REGULAR_FONT_URL = '/fonts/Carlito-Regular.ttf'
const DEFAULT_BOLD_FONT_URL = '/fonts/Carlito-Bold.ttf'

let cachedDefaultRegular: ArrayBuffer | null = null
let cachedDefaultBold: ArrayBuffer | null = null

async function fetchLocalFont(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`无法加载本地字体文件: ${url}`)
  }
  return res.arrayBuffer()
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
