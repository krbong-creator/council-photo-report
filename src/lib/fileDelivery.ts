export interface DeliveryResult {
  method: 'share' | 'download' | 'cancelled'
}

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const narrow = window.innerWidth < 768
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  return narrow || (coarsePointer && uaMobile)
}

export function buildExportFileName(lokasi: string, ext: 'pdf' | 'xlsx'): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const safeLokasi = lokasi
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 36)

  const prefix = safeLokasi ? `Laporan_${safeLokasi}` : 'Laporan_Gambar_Council'
  return `${prefix}_${y}${m}${d}.${ext}`
}

export async function deliverExportFile(
  blob: Blob,
  fileName: string,
  mimeType: string,
  preferNativeShare: boolean,
): Promise<DeliveryResult> {
  if (preferNativeShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: mimeType })
      const shareData: ShareData = {
        files: [file],
        title: fileName,
      }
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare(shareData) : false

      if (canShareFiles) {
        await navigator.share(shareData)
        return { method: 'share' }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { method: 'cancelled' }
      }
      // Fall through to standard file download
      console.warn('Web Share API 不可用或失败，自动切换为直接下载', err)
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return { method: 'download' }
}
