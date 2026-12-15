import {
  ArrowLeftRight,
  Building2,
  ClipboardPaste,
  CopyCheck,
  Download,
  Eraser,
  FileSpreadsheet,
  FileText,
  FolderUp,
  Layers,
  Loader2,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { A4PagePreview } from './components/A4PagePreview'
import { CompanyManagerModal } from './components/CompanyManagerModal'
import { ConfirmClearModal } from './components/ConfirmClearModal'
import { FontSettingsModal } from './components/FontSettingsModal'
import { MobileImportSheet } from './components/MobileImportSheet'
import { MobilePageStream } from './components/MobilePageStream'
import {
  APP_VERSION,
  DEFAULT_COMPANY_NAME,
  PAGE_NUMBER_OPTIONS,
  getSlotLabel,
} from './constants/layout'
import { usePhotoUrls } from './hooks/usePhotoUrls'
import { loadSavedCompanies, saveCompanies } from './lib/companyStore'
import {
  clearAllPhotosAndDraft,
  deleteCustomFont,
  deletePhotoBlob,
  deletePhotoBlobs,
  getCustomFontMeta,
  loadDraft,
  saveCustomFont,
  saveDraft,
  savePhotoBlob,
} from './lib/db'
import { buildExportFileName, deliverExportFile, isMobileDevice } from './lib/fileDelivery'
import {
  loadPdfFontMode,
  savePdfFontMode,
  syncCustomFontsToPreview,
  validateTrueTypeFontBuffer,
} from './lib/fontLoader'
import { generateId, naturalSortFiles, processImagesSerially } from './lib/imageProcessor'
import type {
  ColumnKey,
  CustomFontMeta,
  ImportProgress,
  PageNumberStyle,
  PageSlotsTuple,
  PdfFontMode,
  PhotoSlot,
  ReportPage,
  RotationDeg,
  SwapSelection,
} from './types/report'

function createEmptySlots(): PageSlotsTuple {
  return [null, null, null, null, null, null]
}

function createBlankPage(syarikat = DEFAULT_COMPANY_NAME, lokasi = ''): ReportPage {
  return {
    id: generateId('page'),
    syarikat,
    lokasi,
    slots: createEmptySlots(),
  }
}

type ImportTargetMode =
  | { kind: 'batch_all' }
  | { kind: 'column'; colKey: ColumnKey }
  | { kind: 'slot'; pageIndex: number; slotIndex: number }

const COLUMN_INDEX_MAP: Record<ColumnKey, 0 | 1 | 2> = {
  sebelum: 0,
  semasa: 1,
  selepas: 2,
}

export function App() {
  const [companies, setCompanies] = useState<string[]>(() => loadSavedCompanies())
  const [pages, setPages] = useState<ReportPage[]>(() => [
    createBlankPage(loadSavedCompanies()[0] ?? DEFAULT_COMPANY_NAME, ''),
  ])
  const [pageNumberStyle, setPageNumberStyle] = useState<PageNumberStyle>('en')
  const [hydrated, setHydrated] = useState(false)

  const [fontMeta, setFontMeta] = useState<CustomFontMeta>({
    regularName: null,
    boldName: null,
  })
  const [pdfFontMode, setPdfFontMode] = useState<PdfFontMode>(() => loadPdfFontMode())
  const [swapSource, setSwapSource] = useState<SwapSelection | null>(null)
  const [progress, setProgress] = useState<ImportProgress>({
    active: false,
    current: 0,
    total: 0,
    label: '',
  })
  const [exportingType, setExportingType] = useState<'pdf' | 'xlsx' | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const [showCompanyModal, setShowCompanyModal] = useState(false)
  const [showFontModal, setShowFontModal] = useState(false)
  const [showClearModal, setShowClearModal] = useState(false)
  const [showMobileImportSheet, setShowMobileImportSheet] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const pendingImportModeRef = useRef<ImportTargetMode>({ kind: 'batch_all' })
  const pagesRef = useRef<ReportPage[]>(pages)
  useEffect(() => {
    pagesRef.current = pages
  }, [pages])

  const { urls: photoUrls, registerImmediateBlob, revokeAll } = usePhotoUrls(pages)

  const showToast = useCallback((message: string) => {
    setToast(message)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  // Hydrate persisted draft & custom TTF fonts from IndexedDB on startup
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [draft, fonts] = await Promise.all([loadDraft(), getCustomFontMeta()])
        if (!active) return
        if (draft && Array.isArray(draft.pages) && draft.pages.length > 0) {
          setPages(draft.pages)
          if (draft.pageNumberStyle) {
            setPageNumberStyle(draft.pageNumberStyle)
          }
        }
        setFontMeta(fonts)
        await syncCustomFontsToPreview()
      } catch (err) {
        console.warn('恢复本地草稿失败', err)
      } finally {
        if (active) setHydrated(true)
      }
    })()

    return () => {
      active = false
    }
  }, [])

  // Persist draft automatically to IndexedDB whenever pages or page number style change
  useEffect(() => {
    if (!hydrated) return
    const timer = window.setTimeout(() => {
      void saveDraft({
        pages,
        pageNumberStyle,
        updatedAt: Date.now(),
      }).catch((err) => console.warn('自动保存草稿失败', err))
    }, 220)
    return () => window.clearTimeout(timer)
  }, [pages, pageNumberStyle, hydrated])

  const totalPhotoCount = useMemo(
    () => pages.reduce((sum, p) => sum + p.slots.filter(Boolean).length, 0),
    [pages],
  )

  const isBusy = progress.active || exportingType !== null

  const ingestFiles = useCallback(
    async (rawFiles: File[], mode: ImportTargetMode) => {
      if (rawFiles.length === 0) return

      const sorted = naturalSortFiles(rawFiles)
      setProgress({
        active: true,
        current: 0,
        total: sorted.length,
        label: '正在本地压缩并剥离 EXIF 隐私信息...',
      })

      try {
        const processed = await processImagesSerially(sorted, (current, total) => {
          setProgress({
            active: true,
            current,
            total,
            label: `正在串行处理照片 (${current} / ${total})...`,
          })
        })

        if (processed.length === 0) {
          showToast('未检测到可用的图片文件')
          return
        }

        // Persist compressed Blobs sequentially into IndexedDB
        const newSlots: PhotoSlot[] = []
        for (let i = 0; i < processed.length; i++) {
          const item = processed[i]
          const id = generateId('img')
          await savePhotoBlob({
            id,
            blob: item.blob,
            width: item.width,
            height: item.height,
            createdAt: Date.now(),
          })
          registerImmediateBlob(id, item.blob)
          newSlots.push({
            id,
            fit: 'contain',
            rotation: 0,
            width: item.width,
            height: item.height,
            fileName: item.fileName,
          })
        }

        // Place new slots into pages according to import mode
        const replacedIds: string[] = []
        setPages((prev) => {
          const next: ReportPage[] = prev.map((p) => ({
            ...p,
            slots: [...p.slots] as PageSlotsTuple,
          }))
          const templateSyarikat = next[0]?.syarikat ?? companies[0] ?? DEFAULT_COMPANY_NAME
          const templateLokasi = next[0]?.lokasi ?? ''

          let cursor = 0

          if (mode.kind === 'column') {
            const colIdx = COLUMN_INDEX_MAP[mode.colKey]
            const colSlots = [colIdx, colIdx + 3]

            for (let pIdx = 0; pIdx < next.length && cursor < newSlots.length; pIdx++) {
              for (const sIdx of colSlots) {
                if (cursor >= newSlots.length) break
                if (!next[pIdx].slots[sIdx]) {
                  next[pIdx].slots[sIdx] = newSlots[cursor++]
                }
              }
            }
            while (cursor < newSlots.length) {
              const page = createBlankPage(templateSyarikat, templateLokasi)
              for (const sIdx of colSlots) {
                if (cursor >= newSlots.length) break
                page.slots[sIdx] = newSlots[cursor++]
              }
              next.push(page)
            }
          } else if (mode.kind === 'slot') {
            // Fill starting at clicked/dropped slot; if single file replaces target, otherwise fills forward
            let pIdx = mode.pageIndex
            let sIdx = mode.slotIndex

            if (newSlots.length === 1 && next[pIdx]?.slots[sIdx]) {
              const old = next[pIdx].slots[sIdx]
              if (old) replacedIds.push(old.id)
              next[pIdx].slots[sIdx] = newSlots[0]
              cursor = 1
            } else {
              while (cursor < newSlots.length) {
                while (pIdx >= next.length) {
                  next.push(createBlankPage(templateSyarikat, templateLokasi))
                }
                const existing = next[pIdx].slots[sIdx]
                if (!existing || (pIdx === mode.pageIndex && sIdx === mode.slotIndex && cursor === 0)) {
                  if (existing) replacedIds.push(existing.id)
                  next[pIdx].slots[sIdx] = newSlots[cursor++]
                }
                sIdx++
                if (sIdx >= 6) {
                  sIdx = 0
                  pIdx++
                }
              }
            }
          } else {
            // batch_all: sequentially fill every empty slot, then auto-append pages (6 per page)
            for (let pIdx = 0; pIdx < next.length && cursor < newSlots.length; pIdx++) {
              for (let sIdx = 0; sIdx < 6 && cursor < newSlots.length; sIdx++) {
                if (!next[pIdx].slots[sIdx]) {
                  next[pIdx].slots[sIdx] = newSlots[cursor++]
                }
              }
            }
            while (cursor < newSlots.length) {
              const page = createBlankPage(templateSyarikat, templateLokasi)
              for (let sIdx = 0; sIdx < 6 && cursor < newSlots.length; sIdx++) {
                page.slots[sIdx] = newSlots[cursor++]
              }
              next.push(page)
            }
          }

          return next
        })

        if (replacedIds.length > 0) {
          void deletePhotoBlobs(replacedIds)
        }

        const modeLabel =
          mode.kind === 'column'
            ? `${mode.colKey.charAt(0).toUpperCase() + mode.colKey.slice(1)} 栏`
            : '报告格子'
        showToast(`已成功导入 ${newSlots.length} 张照片至${modeLabel}（已剥离 EXIF）`)
      } catch (err) {
        console.error('导入照片失败', err)
        showToast('导入照片时出现错误，请重试')
      } finally {
        setProgress({ active: false, current: 0, total: 0, label: '' })
      }
    },
    [companies, registerImmediateBlob, showToast],
  )

  // Desktop Ctrl+V clipboard image paste anywhere on page -> fills next empty slot & auto-creates page
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (isBusy) return
      const items = e.clipboardData?.items
      if (!items) return

      const imageFiles: File[] = []
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            const ext = file.type.split('/')[1] || 'png'
            const namedFile =
              file.name && file.name !== 'image.png'
                ? file
                : new File([file], `paste_${Date.now()}_${i}.${ext}`, { type: file.type })
            imageFiles.push(namedFile)
          }
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault()
        void ingestFiles(imageFiles, { kind: 'batch_all' })
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [ingestFiles, isBusy])

  const openFilePicker = useCallback((mode: ImportTargetMode) => {
    pendingImportModeRef.current = mode
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
      fileInputRef.current.click()
    }
  }, [])

  const handleUpdateHeader = useCallback(
    (pageIndex: number, field: 'syarikat' | 'lokasi', value: string) => {
      setPages((prev) =>
        prev.map((page, idx) => (idx === pageIndex ? { ...page, [field]: value } : page)),
      )
    },
    [],
  )

  const handleToggleFit = useCallback((pageIndex: number, slotIndex: number) => {
    setPages((prev) =>
      prev.map((page, idx) => {
        if (idx !== pageIndex) return page
        const nextSlots = [...page.slots] as PageSlotsTuple
        const slot = nextSlots[slotIndex]
        if (!slot) return page
        nextSlots[slotIndex] = {
          ...slot,
          fit: slot.fit === 'contain' ? 'cover' : 'contain',
        }
        return { ...page, slots: nextSlots }
      }),
    )
  }, [])

  const handleRotateSlot = useCallback((pageIndex: number, slotIndex: number) => {
    setPages((prev) =>
      prev.map((page, idx) => {
        if (idx !== pageIndex) return page
        const nextSlots = [...page.slots] as PageSlotsTuple
        const slot = nextSlots[slotIndex]
        if (!slot) return page
        const nextRot = ((slot.rotation + 90) % 360) as RotationDeg
        nextSlots[slotIndex] = { ...slot, rotation: nextRot }
        return { ...page, slots: nextSlots }
      }),
    )
  }, [])

  const handleClearSlot = useCallback((pageIndex: number, slotIndex: number) => {
    const existing = pagesRef.current[pageIndex]?.slots[slotIndex]
    if (existing) {
      void deletePhotoBlob(existing.id)
    }
    setSwapSource((prev) =>
      prev && prev.pageIndex === pageIndex && prev.slotIndex === slotIndex ? null : prev,
    )
    setPages((prev) =>
      prev.map((page, idx) => {
        if (idx !== pageIndex) return page
        const nextSlots = [...page.slots] as PageSlotsTuple
        nextSlots[slotIndex] = null
        return { ...page, slots: nextSlots }
      }),
    )
  }, [])

  const handleSwapClick = useCallback(
    (pageIndex: number, slotIndex: number) => {
      if (!swapSource) {
        if (!pagesRef.current[pageIndex]?.slots[slotIndex]) return
        setSwapSource({ pageIndex, slotIndex })
        return
      }

      if (swapSource.pageIndex === pageIndex && swapSource.slotIndex === slotIndex) {
        setSwapSource(null)
        return
      }

      const src = swapSource
      setPages((prev) => {
        const next = prev.map((p) => ({ ...p, slots: [...p.slots] as PageSlotsTuple }))
        const temp = next[src.pageIndex].slots[src.slotIndex]
        next[src.pageIndex].slots[src.slotIndex] = next[pageIndex].slots[slotIndex]
        next[pageIndex].slots[slotIndex] = temp
        return next
      })
      setSwapSource(null)
      showToast('已互换两张照片位置')
    },
    [swapSource, showToast],
  )

  const handleAddPage = useCallback(() => {
    setPages((prev) => {
      const first = prev[0]
      return [
        ...prev,
        createBlankPage(
          first?.syarikat ?? companies[0] ?? DEFAULT_COMPANY_NAME,
          first?.lokasi ?? '',
        ),
      ]
    })
    showToast('已新增 1 页（已继承第 1 页抬头）')
  }, [companies, showToast])

  const handleInsertPageAfter = useCallback(
    (pageIndex: number) => {
      setPages((prev) => {
        const refPage = prev[pageIndex] ?? prev[0]
        const next = [...prev]
        next.splice(
          pageIndex + 1,
          0,
          createBlankPage(
            refPage?.syarikat ?? companies[0] ?? DEFAULT_COMPANY_NAME,
            refPage?.lokasi ?? '',
          ),
        )
        return next
      })
    },
    [companies],
  )

  const handleDeletePage = useCallback((pageIndex: number) => {
    const target = pagesRef.current[pageIndex]
    if (!target || pagesRef.current.length <= 1) return

    const idsToDelete = target.slots
      .filter((s): s is PhotoSlot => Boolean(s))
      .map((s) => s.id)
    if (idsToDelete.length > 0) {
      void deletePhotoBlobs(idsToDelete)
    }

    setSwapSource(null)
    setPages((prev) => prev.filter((_, idx) => idx !== pageIndex))
  }, [])

  const handleSyncHeaderToAll = useCallback(() => {
    setPages((prev) => {
      if (prev.length <= 1) return prev
      const { syarikat, lokasi } = prev[0]
      return prev.map((p, idx) => (idx === 0 ? p : { ...p, syarikat, lokasi }))
    })
    showToast('已将第 1 页的 Syarikat 和 Lokasi 同步到全部页面')
  }, [showToast])

  const handleCleanEmptyPages = useCallback(() => {
    let removedCount = 0
    setPages((prev) => {
      const nonEmpty = prev.filter((p) => p.slots.some(Boolean))
      if (nonEmpty.length === 0) {
        removedCount = prev.length - 1
        return [prev[0]]
      }
      removedCount = prev.length - nonEmpty.length
      return nonEmpty
    })
    setSwapSource(null)
    showToast(removedCount > 0 ? `已清理 ${removedCount} 个空白页` : '没有需要清理的空白页')
  }, [showToast])

  const handleConfirmClearAll = useCallback(async () => {
    setShowClearModal(false)
    setSwapSource(null)
    revokeAll()
    try {
      await clearAllPhotosAndDraft()
    } catch (err) {
      console.warn('清理 IndexedDB 失败', err)
    }
    const defaultCompany = companies[0] ?? DEFAULT_COMPANY_NAME
    setPages([createBlankPage(defaultCompany, '')])
    showToast('已彻底清空本机全部照片与草稿缓存')
  }, [companies, revokeAll, showToast])

  const handleSaveCompanies = useCallback((nextList: string[]) => {
    const saved = saveCompanies(nextList)
    setCompanies(saved)
  }, [])

  const handleApplyCompanyToAll = useCallback(
    (company: string) => {
      setPages((prev) => prev.map((p) => ({ ...p, syarikat: company })))
      showToast(`已将全部页面的 Syarikat 更新为「${company}」`)
    },
    [showToast],
  )

  const handleChangePdfFontMode = useCallback(
    (mode: PdfFontMode) => {
      setPdfFontMode(mode)
      savePdfFontMode(mode)
      showToast(
        mode === 'standard'
          ? '已切换为 PDF 原生标准字体（100% 防丢字模式）'
          : '已切换为 Carlito / 自定义 TTF 字体（完整嵌入模式）',
      )
    },
    [showToast],
  )

  const handleUploadCustomFont = useCallback(
    async (slot: 'regular' | 'bold', file: File) => {
      const buffer = await file.arrayBuffer()
      validateTrueTypeFontBuffer(buffer, file.name)
      await saveCustomFont(slot, file.name, buffer)
      const meta = await getCustomFontMeta()
      setFontMeta(meta)
      await syncCustomFontsToPreview()
      showToast(`已加载本地 TrueType 字体：${file.name}`)
    },
    [showToast],
  )

  const handleResetCustomFont = useCallback(
    async (slot: 'regular' | 'bold') => {
      await deleteCustomFont(slot)
      const meta = await getCustomFontMeta()
      setFontMeta(meta)
      await syncCustomFontsToPreview()
      showToast('已恢复为默认内置 Carlito 字体')
    },
    [showToast],
  )

  const handleExportPdf = useCallback(async () => {
    if (isBusy) return
    setExportingType('pdf')
    setProgress({
      active: true,
      current: 0,
      total: pages.length,
      label: '正在离线生成 A4 横向 PDF...',
    })

    try {
      const { generateReportPdf } = await import('./lib/pdfExporter')
      const pdfBlob = await generateReportPdf(
        pages,
        pageNumberStyle,
        pdfFontMode,
        (cur, tot, detail) => {
          setProgress({ active: true, current: cur, total: tot, label: detail })
        },
      )
      const fileName = buildExportFileName(pages[0]?.lokasi ?? '', 'pdf')
      const result = await deliverExportFile(
        pdfBlob,
        fileName,
        'application/pdf',
        isMobileDevice(),
      )
      if (result.method === 'share') {
        showToast('已呼出系统分享，可直接转发至 WhatsApp')
      } else if (result.method === 'download') {
        showToast(`PDF 已导出：${fileName}`)
      }
    } catch (err) {
      console.error('导出 PDF 失败', err)
      showToast(err instanceof Error ? `导出 PDF 失败：${err.message}` : '导出 PDF 失败，请重试')
    } finally {
      setExportingType(null)
      setProgress({ active: false, current: 0, total: 0, label: '' })
    }
  }, [isBusy, pages, pageNumberStyle, pdfFontMode, showToast])

  const handleExportExcel = useCallback(async () => {
    if (isBusy) return
    setExportingType('xlsx')
    setProgress({
      active: true,
      current: 0,
      total: pages.length,
      label: '正在离线生成 Excel (.xlsx)...',
    })

    try {
      const { generateReportExcel } = await import('./lib/excelExporter')
      const xlsxBlob = await generateReportExcel(pages, pageNumberStyle, (cur, tot, detail) => {
        setProgress({ active: true, current: cur, total: tot, label: detail })
      })
      const fileName = buildExportFileName(pages[0]?.lokasi ?? '', 'xlsx')
      const result = await deliverExportFile(
        xlsxBlob,
        fileName,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        isMobileDevice(),
      )
      if (result.method === 'share') {
        showToast('已呼出系统分享（Excel 文件）')
      } else if (result.method === 'download') {
        showToast(`Excel 已导出：${fileName}`)
      }
    } catch (err) {
      console.error('导出 Excel 失败', err)
      showToast('导出 Excel 失败，请重试')
    } finally {
      setExportingType(null)
      setProgress({ active: false, current: 0, total: 0, label: '' })
    }
  }, [isBusy, pages, pageNumberStyle, showToast])

  const swapOriginLabel = useMemo(() => {
    if (!swapSource) return null
    const { rowNum, colLabel } = getSlotLabel(swapSource.slotIndex)
    return `第 ${swapSource.pageIndex + 1} 页 · 第 ${rowNum} 行 · ${colLabel}`
  }, [swapSource])

  return (
    <div className="min-h-screen bg-[#eef1f6] text-slate-900">
      {/* Shared hidden multi-file image input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length > 0) {
            void ingestFiles(files, pendingImportModeRef.current)
          }
        }}
      />

      {/* Sticky Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Brand & Offline Privacy Indicator */}
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt=""
              className="h-8 w-8 shrink-0 rounded-lg shadow-xs"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-[13px] font-bold tracking-tight text-slate-900 sm:text-base">
                  Council 施工照片报告
                  <span className="hidden sm:inline">生成器</span>
                </h1>
                <span
                  id="app-version-badge"
                  className="shrink-0 rounded-md bg-[#0f3d66] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white"
                  title="当前应用版本号"
                >
                  {APP_VERSION}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate sm:hidden">纯本地离线 · 零上传</span>
                <span className="hidden truncate sm:inline">
                  纯本地离线 · 零上传 · EXIF 自动剥离
                </span>
              </div>
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Page Number Style Dropdown (Desktop) */}
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 lg:flex">
              <span className="text-[11px] font-medium text-slate-500">页码</span>
              <select
                id="page-number-style-desktop"
                value={pageNumberStyle}
                onChange={(e) => setPageNumberStyle(e.target.value as PageNumberStyle)}
                className="bg-transparent text-xs font-medium text-slate-800 outline-none"
                aria-label="页码显示格式"
              >
                {PAGE_NUMBER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              id="btn-company-manager"
              type="button"
              onClick={() => setShowCompanyModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 hover:text-[#0f3d66]"
              title="管理常用公司名单"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">常用公司</span>
            </button>

            <button
              id="btn-font-settings"
              type="button"
              onClick={() => setShowFontModal(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                pdfFontMode === 'standard'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0f3d66]'
              }`}
              title="PDF 字体设置（支持 Carlito / 自定义 .ttf / 标准字体防丢字模式）"
            >
              <Type className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {pdfFontMode === 'standard'
                  ? '标准字体(防丢字)'
                  : fontMeta.regularName
                    ? '已用自定义字体'
                    : '字体设置'}
              </span>
            </button>

            {/* Prominent Privacy Wipe Button */}
            <button
              id="btn-clear-all"
              type="button"
              disabled={isBusy}
              onClick={() => setShowClearModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
              title="一键彻底清除本机 IndexedDB 中的所有照片和草稿"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">清空全部照片与草稿</span>
              <span className="md:hidden">清空</span>
            </button>

            {/* Desktop Export Buttons */}
            <div className="hidden items-center gap-1.5 border-l border-slate-200 pl-2 md:flex">
              <button
                id="btn-export-xlsx-desktop"
                type="button"
                disabled={isBusy}
                onClick={() => void handleExportExcel()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {exportingType === 'xlsx' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                )}
                导出 .xlsx（备用）
              </button>

              <button
                id="btn-export-pdf-desktop"
                type="button"
                disabled={isBusy}
                onClick={() => void handleExportPdf()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d66] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#155286] disabled:opacity-50"
              >
                {exportingType === 'pdf' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                导出 PDF
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Batch Import & Quick Action Toolbar */}
        <div className="hidden border-t border-slate-100 bg-slate-50/90 md:block">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-5 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="btn-batch-all"
                type="button"
                disabled={isBusy}
                onClick={() => openFilePicker({ kind: 'batch_all' })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d66] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#155286] disabled:opacity-50"
              >
                <FolderUp className="h-3.5 w-3.5" />
                整批导入（每6张分页）
              </button>

              <div className="mx-0.5 h-4 w-px bg-slate-300" />

              <button
                id="btn-batch-sebelum"
                type="button"
                disabled={isBusy}
                onClick={() => openFilePicker({ kind: 'column', colKey: 'sebelum' })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5 text-slate-500" />
                批量导入 Sebelum
              </button>

              <button
                id="btn-batch-semasa"
                type="button"
                disabled={isBusy}
                onClick={() => openFilePicker({ kind: 'column', colKey: 'semasa' })}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50/80 px-2.5 py-1.5 text-xs font-medium text-sky-900 transition hover:bg-sky-100 disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5 text-sky-700" />
                批量导入 Semasa
              </button>

              <button
                id="btn-batch-selepas"
                type="button"
                disabled={isBusy}
                onClick={() => openFilePicker({ kind: 'column', colKey: 'selepas' })}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-medium text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5 text-emerald-700" />
                批量导入 Selepas
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Compact page-number selector on md..lg screens */}
              <select
                value={pageNumberStyle}
                onChange={(e) => setPageNumberStyle(e.target.value as PageNumberStyle)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 outline-none lg:hidden"
                aria-label="页码样式"
              >
                {PAGE_NUMBER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    页码: {opt.label}
                  </option>
                ))}
              </select>

              <button
                id="btn-sync-header"
                type="button"
                onClick={handleSyncHeaderToAll}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#0f3d66]"
              >
                <CopyCheck className="h-3.5 w-3.5" />
                同步第1页抬头到全部页
              </button>

              <button
                id="btn-clean-empty-pages"
                type="button"
                onClick={handleCleanEmptyPages}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <Eraser className="h-3.5 w-3.5" />
                清理空白页
              </button>

              <button
                id="btn-add-page-desktop"
                type="button"
                onClick={handleAddPage}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#0f3d66]"
              >
                <Plus className="h-3.5 w-3.5" />
                新增一页
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Compact Sub-Bar (Page Number Style & Summary) */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/90 px-3 py-1.5 text-xs md:hidden">
          <span className="font-medium text-slate-600">
            共 {pages.length} 页 · {totalPhotoCount} 张照片
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">页码:</span>
            <select
              value={pageNumberStyle}
              onChange={(e) => setPageNumberStyle(e.target.value as PageNumberStyle)}
              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-800 outline-none"
              aria-label="页码显示格式"
            >
              {PAGE_NUMBER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Serial Processing / Export Progress Bar */}
      {progress.active && (
        <div className="sticky top-[57px] z-30 border-b border-sky-200 bg-sky-50/95 px-4 py-2.5 shadow-xs backdrop-blur-sm md:top-[101px]">
          <div className="mx-auto flex max-w-[1040px] items-center gap-3">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0f3d66]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs font-medium text-[#0f3d66]">
                <span className="truncate">{progress.label}</span>
                {progress.total > 0 && (
                  <span className="ml-2 shrink-0 tabular-nums">
                    {progress.current} / {progress.total}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-sky-200/80">
                <div
                  className="h-full rounded-full bg-[#0f3d66] transition-all duration-150"
                  style={{
                    width:
                      progress.total > 0
                        ? `${Math.min(100, Math.round((progress.current / progress.total) * 100))}%`
                        : '35%',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Swap Selection Banner */}
      {swapOriginLabel && (
        <div className="sticky top-[57px] z-20 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 shadow-xs md:top-[101px]">
          <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium">
              <ArrowLeftRight className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                调换模式：已选中 <strong>{swapOriginLabel}</strong>，请点击任意目标格子完成互换
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSwapSource(null)}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
            >
              <X className="h-3.5 w-3.5" />
              取消调换
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto max-w-[1400px] px-3 py-4 sm:px-5 md:py-6">
        {/* Desktop Hint Strip */}
        <div className="mx-auto mb-4 hidden max-w-[1040px] items-center justify-between rounded-xl border border-slate-200/90 bg-white/80 px-4 py-2 text-xs text-slate-600 md:flex">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4 text-[#0f3d66]" />
            <span>
              快捷提示：网页任意处按{' '}
              <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                Ctrl + V
              </kbd>{' '}
              可直接连续粘贴剪贴板照片（如从 WhatsApp 复制），或将图片拖拽至任意空格。
            </span>
          </div>
          <span className="shrink-0 font-medium text-slate-500">
            共 {pages.length} 页 · {totalPhotoCount} 张照片
          </span>
        </div>

        {/* Desktop WYSIWYG A4 Multi-Page Canvas (>=768px) */}
        <div className="hidden space-y-8 pb-12 md:block">
          {pages.map((page, pageIndex) => (
            <A4PagePreview
              key={page.id}
              page={page}
              pageIndex={pageIndex}
              totalPages={pages.length}
              pageNumberStyle={pageNumberStyle}
              companies={companies}
              photoUrls={photoUrls}
              swapSource={swapSource}
              onUpdateHeader={handleUpdateHeader}
              onSelectSlotFiles={(pIdx, sIdx, files) => {
                void ingestFiles(files, { kind: 'slot', pageIndex: pIdx, slotIndex: sIdx })
              }}
              onToggleFit={handleToggleFit}
              onRotateSlot={handleRotateSlot}
              onClearSlot={handleClearSlot}
              onSwapClick={handleSwapClick}
              onInsertPageAfter={handleInsertPageAfter}
              onDeletePage={handleDeletePage}
              onRequestSlotFilePicker={(pIdx, sIdx) =>
                openFilePicker({ kind: 'slot', pageIndex: pIdx, slotIndex: sIdx })
              }
            />
          ))}

          <div className="mx-auto flex max-w-[1040px] justify-center pt-1">
            <button
              type="button"
              onClick={handleAddPage}
              className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/80 px-6 py-3 text-sm font-medium text-slate-600 transition hover:border-[#0f3d66] hover:bg-white hover:text-[#0f3d66]"
            >
              <Plus className="h-4 w-4" />
              新增一页 A4 横向报告（自动继承第 1 页抬头）
            </button>
          </div>
        </div>

        {/* Mobile Vertical Card Stream (<768px) */}
        <div className="md:hidden">
          <MobilePageStream
            pages={pages}
            companies={companies}
            photoUrls={photoUrls}
            swapSource={swapSource}
            onUpdateHeader={handleUpdateHeader}
            onToggleFit={handleToggleFit}
            onRotateSlot={handleRotateSlot}
            onClearSlot={handleClearSlot}
            onSwapClick={handleSwapClick}
            onInsertPageAfter={handleInsertPageAfter}
            onDeletePage={handleDeletePage}
            onRequestSlotFilePicker={(pIdx, sIdx) =>
              openFilePicker({ kind: 'slot', pageIndex: pIdx, slotIndex: sIdx })
            }
          />
        </div>
      </main>

      {/* Mobile Fixed Floating Bottom Action Bar (<768px) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pt-2.5 pb-3 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        aria-label="移动端快捷操作栏"
      >
        <div className="mx-auto flex max-w-md items-center gap-2">
          <button
            id="btn-mobile-import-menu"
            type="button"
            disabled={isBusy}
            onClick={() => setShowMobileImportSheet(true)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-800 active:bg-slate-200/70 disabled:opacity-50"
          >
            <FolderUp className="h-4 w-4 text-[#0f3d66]" />
            批量选图
          </button>

          <button
            id="btn-export-pdf-mobile"
            type="button"
            disabled={isBusy}
            onClick={() => void handleExportPdf()}
            className="inline-flex flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-[#0f3d66] px-4 py-3 text-sm font-semibold text-white shadow-sm active:bg-[#155286] disabled:opacity-50"
          >
            {exportingType === 'pdf' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
              <Share2 className="h-4 w-4" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            导出 PDF
          </button>

          <button
            id="btn-export-xlsx-mobile"
            type="button"
            disabled={isBusy}
            onClick={() => void handleExportExcel()}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-xs font-semibold text-emerald-800 active:bg-emerald-100 disabled:opacity-50"
            title="导出 Excel (.xlsx) 备用"
          >
            {exportingType === 'xlsx' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            <span>.xlsx</span>
          </button>
        </div>
      </nav>

      {/* Modals & Mobile Sheet */}
      <CompanyManagerModal
        open={showCompanyModal}
        companies={companies}
        currentCompany={pages[0]?.syarikat ?? ''}
        onClose={() => setShowCompanyModal(false)}
        onSaveCompanies={handleSaveCompanies}
        onApplyCompanyToAll={handleApplyCompanyToAll}
      />

      <FontSettingsModal
        open={showFontModal}
        fontMeta={fontMeta}
        pdfFontMode={pdfFontMode}
        onClose={() => setShowFontModal(false)}
        onChangePdfFontMode={handleChangePdfFontMode}
        onUploadFont={handleUploadCustomFont}
        onResetFont={handleResetCustomFont}
      />

      <ConfirmClearModal
        open={showClearModal}
        photoCount={totalPhotoCount}
        pageCount={pages.length}
        onCancel={() => setShowClearModal(false)}
        onConfirm={() => void handleConfirmClearAll()}
      />

      <MobileImportSheet
        open={showMobileImportSheet}
        onClose={() => setShowMobileImportSheet(false)}
        onBatchAll={() => openFilePicker({ kind: 'batch_all' })}
        onBatchColumn={(colKey) => openFilePicker({ kind: 'column', colKey })}
        onAddPage={handleAddPage}
        onSyncHeader={handleSyncHeaderToAll}
        onCleanEmptyPages={handleCleanEmptyPages}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/92 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-sm md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  )
}

export default App
