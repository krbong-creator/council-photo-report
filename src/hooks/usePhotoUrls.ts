import { useCallback, useEffect, useRef, useState } from 'react'
import { getPhotoBlob } from '../lib/db'
import type { ReportPage } from '../types/report'

/**
 * Manages ObjectURL lifecycle for all visible photo slots.
 * Automatically revokes ObjectURLs whenever photos are deleted, replaced, or cleared,
 * keeping memory footprint flat even with 100+ imported photos.
 */
export function usePhotoUrls(pages: ReportPage[]) {
  const urlMapRef = useRef<Map<string, string>>(new Map())
  const loadingSetRef = useRef<Set<string>>(new Set())
  const [urls, setUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    const activeIds = new Set<string>()
    for (const page of pages) {
      for (const slot of page.slots) {
        if (slot) activeIds.add(slot.id)
      }
    }

    // Revoke any URLs no longer referenced by any slot
    let revokedAny = false
    for (const [id, url] of Array.from(urlMapRef.current.entries())) {
      if (!activeIds.has(id)) {
        URL.revokeObjectURL(url)
        urlMapRef.current.delete(id)
        revokedAny = true
      }
    }

    if (revokedAny) {
      setUrls(Object.fromEntries(urlMapRef.current.entries()))
    }

    // Load missing Blobs from IndexedDB sequentially in small batches
    const missingIds = Array.from(activeIds).filter(
      (id) => !urlMapRef.current.has(id) && !loadingSetRef.current.has(id),
    )

    if (missingIds.length === 0) return

    ;(async () => {
      let addedAny = false
      for (const id of missingIds) {
        if (cancelled) break
        loadingSetRef.current.add(id)
        try {
          const rec = await getPhotoBlob(id)
          if (cancelled) break
          if (rec?.blob && !urlMapRef.current.has(id)) {
            const objectUrl = URL.createObjectURL(rec.blob)
            urlMapRef.current.set(id, objectUrl)
            addedAny = true
          }
        } catch (err) {
          console.warn(`读取照片 Blob 失败 (${id})`, err)
        } finally {
          loadingSetRef.current.delete(id)
        }
      }
      if (!cancelled && addedAny) {
        setUrls(Object.fromEntries(urlMapRef.current.entries()))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [pages])

  const registerImmediateBlob = useCallback((id: string, blob: Blob) => {
    const existing = urlMapRef.current.get(id)
    if (existing) {
      URL.revokeObjectURL(existing)
    }
    const nextUrl = URL.createObjectURL(blob)
    urlMapRef.current.set(id, nextUrl)
    setUrls(Object.fromEntries(urlMapRef.current.entries()))
  }, [])

  const revokeAll = useCallback(() => {
    for (const url of urlMapRef.current.values()) {
      URL.revokeObjectURL(url)
    }
    urlMapRef.current.clear()
    loadingSetRef.current.clear()
    setUrls({})
  }, [])

  useEffect(() => {
    const mapAtMount = urlMapRef.current
    return () => {
      for (const url of mapAtMount.values()) {
        URL.revokeObjectURL(url)
      }
      mapAtMount.clear()
    }
  }, [])

  return { urls, registerImmediateBlob, revokeAll }
}
