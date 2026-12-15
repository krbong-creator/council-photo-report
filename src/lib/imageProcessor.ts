import type { FitMode, RotationDeg } from '../types/report'

export const MAX_LONG_EDGE_PX = 1100
export const JPEG_QUALITY = 0.8

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

export function naturalSortFiles(files: File[]): File[] {
  return [...files].sort((a, b) => naturalCollator.compare(a.name, b.name))
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

async function decodeImageSource(
  blob: Blob,
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      }
    } catch {
      // Fall back to HTMLImageElement for formats createImageBitmap might reject
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('无法解析该图片文件'))
    }
    img.src = url
  })
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Canvas 图片压缩失败'))
        }
      },
      'image/jpeg',
      quality,
    )
  })
}

/**
 * Redraws image onto a fresh Canvas (max long edge 1100px, JPEG 0.80).
 * Automatically strips all EXIF metadata (GPS, device model, timestamps) and
 * normalizes orientation while keeping memory usage low.
 */
export async function compressImageStripExif(
  file: Blob,
  maxLongEdge = MAX_LONG_EDGE_PX,
  quality = JPEG_QUALITY,
): Promise<{ blob: Blob; width: number; height: number }> {
  const decoded = await decodeImageSource(file)
  const canvas = document.createElement('canvas')

  try {
    const srcW = decoded.width
    const srcH = decoded.height
    const longEdge = Math.max(srcW, srcH)
    const scale = longEdge > maxLongEdge ? maxLongEdge / longEdge : 1
    const targetW = Math.max(1, Math.round(srcW * scale))
    const targetH = Math.max(1, Math.round(srcH * scale))

    canvas.width = targetW
    canvas.height = targetH

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('浏览器不支持 Canvas 2D 渲染')

    // White background prevents black transparency artifacts when converting PNG/WebP to JPEG
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(decoded.source, 0, 0, targetW, targetH)

    const blob = await canvasToJpegBlob(canvas, quality)
    return { blob, width: targetW, height: targetH }
  } finally {
    decoded.cleanup()
    canvas.width = 0
    canvas.height = 0
  }
}

/**
 * Strict serial (concurrency = 1) image processing queue to prevent memory spikes
 * and browser crashes when importing 100+ high-res phone photos.
 */
export async function processImagesSerially(
  files: File[],
  onProgress?: (current: number, total: number) => void,
): Promise<Array<{ blob: Blob; width: number; height: number; fileName: string }>> {
  const results: Array<{ blob: Blob; width: number; height: number; fileName: string }> = []
  const total = files.length

  for (let i = 0; i < total; i++) {
    const file = files[i]
    onProgress?.(i + 1, total)

    if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)) {
      continue
    }

    try {
      const compressed = await compressImageStripExif(file)
      results.push({
        ...compressed,
        fileName: file.name,
      })
    } catch (err) {
      console.warn(`跳过无法处理的图片: ${file.name}`, err)
    }

    // Yield back to main thread so progress bar renders smoothly and GC can reclaim memory
    await new Promise((resolve) => setTimeout(resolve, 0))
  }

  return results
}

/**
 * Produces an export-ready JPEG Uint8Array that bakes in clockwise rotation (0/90/180/270)
 * and optional cover-cropping to match the exact slot aspect ratio.
 * Fast-paths untouched contain images (rotation=0, fit='contain') with zero re-encoding.
 */
export async function preparePhotoForExport(
  blob: Blob,
  rotation: RotationDeg,
  fit: FitMode,
  slotAspect: number,
  quality = 0.86,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  if (rotation === 0 && fit === 'contain') {
    const buf = await blob.arrayBuffer()
    const decoded = await decodeImageSource(blob)
    const { width, height } = decoded
    decoded.cleanup()
    return { bytes: new Uint8Array(buf), width, height }
  }

  const decoded = await decodeImageSource(blob)
  const rotCanvas = document.createElement('canvas')
  const outCanvas = document.createElement('canvas')

  try {
    const isQuarterTurn = rotation === 90 || rotation === 270
    const rotW = isQuarterTurn ? decoded.height : decoded.width
    const rotH = isQuarterTurn ? decoded.width : decoded.height

    rotCanvas.width = rotW
    rotCanvas.height = rotH
    const rCtx = rotCanvas.getContext('2d', { alpha: false })
    if (!rCtx) throw new Error('Canvas 不可用')

    rCtx.fillStyle = '#FFFFFF'
    rCtx.fillRect(0, 0, rotW, rotH)
    rCtx.translate(rotW / 2, rotH / 2)
    rCtx.rotate((rotation * Math.PI) / 180)
    rCtx.drawImage(decoded.source, -decoded.width / 2, -decoded.height / 2)

    if (fit === 'contain') {
      const outBlob = await canvasToJpegBlob(rotCanvas, quality)
      const buf = await outBlob.arrayBuffer()
      return { bytes: new Uint8Array(buf), width: rotW, height: rotH }
    }

    // Cover crop centered to match exact slotAspect (w / h)
    const currentAspect = rotW / rotH
    let cropX = 0
    let cropY = 0
    let cropW = rotW
    let cropH = rotH

    if (currentAspect > slotAspect) {
      cropW = Math.round(rotH * slotAspect)
      cropX = Math.round((rotW - cropW) / 2)
    } else if (currentAspect < slotAspect) {
      cropH = Math.round(rotW / slotAspect)
      cropY = Math.round((rotH - cropH) / 2)
    }

    outCanvas.width = Math.max(1, cropW)
    outCanvas.height = Math.max(1, cropH)
    const oCtx = outCanvas.getContext('2d', { alpha: false })
    if (!oCtx) throw new Error('Canvas 不可用')

    oCtx.fillStyle = '#FFFFFF'
    oCtx.fillRect(0, 0, outCanvas.width, outCanvas.height)
    oCtx.drawImage(rotCanvas, cropX, cropY, cropW, cropH, 0, 0, outCanvas.width, outCanvas.height)

    const outBlob = await canvasToJpegBlob(outCanvas, quality)
    const buf = await outBlob.arrayBuffer()
    return { bytes: new Uint8Array(buf), width: outCanvas.width, height: outCanvas.height }
  } finally {
    decoded.cleanup()
    rotCanvas.width = 0
    rotCanvas.height = 0
    outCanvas.width = 0
    outCanvas.height = 0
  }
}
