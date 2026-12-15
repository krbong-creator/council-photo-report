import {
  ArrowLeftRight,
  ChevronDown,
  ImagePlus,
  Maximize2,
  Minimize2,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  A4_LAYOUT,
  COLUMNS,
  CONTENT_RIGHT_MM,
  PHOTO_COL_WIDTH_MM,
  PHOTO_GRID_LEFT_MM,
  PHOTO_GRID_WIDTH_MM,
  PHOTO_ROW2_TOP_MM,
  PHOTO_SLOT_ASPECT,
  formatPageNumber,
  getSlotLabel,
} from '../constants/layout'
import type { PageNumberStyle, ReportPage, SwapSelection } from '../types/report'
import { PhotoPreviewImg } from './PhotoPreviewImg'

interface A4PagePreviewProps {
  page: ReportPage
  pageIndex: number
  totalPages: number
  pageNumberStyle: PageNumberStyle
  companies: string[]
  photoUrls: Record<string, string>
  swapSource: SwapSelection | null
  onUpdateHeader: (pageIndex: number, field: 'syarikat' | 'lokasi', value: string) => void
  onSelectSlotFiles: (pageIndex: number, slotIndex: number, files: File[]) => void
  onToggleFit: (pageIndex: number, slotIndex: number) => void
  onRotateSlot: (pageIndex: number, slotIndex: number) => void
  onClearSlot: (pageIndex: number, slotIndex: number) => void
  onSwapClick: (pageIndex: number, slotIndex: number) => void
  onInsertPageAfter: (pageIndex: number) => void
  onDeletePage: (pageIndex: number) => void
  onRequestSlotFilePicker: (pageIndex: number, slotIndex: number) => void
}

const pctX = (mm: number) => `${(mm / A4_LAYOUT.pageWidthMm) * 100}%`
const pctY = (mm: number) => `${(mm / A4_LAYOUT.pageHeightMm) * 100}%`

export function A4PagePreview({
  page,
  pageIndex,
  totalPages,
  pageNumberStyle,
  companies,
  photoUrls,
  swapSource,
  onUpdateHeader,
  onSelectSlotFiles,
  onToggleFit,
  onRotateSlot,
  onClearSlot,
  onSwapClick,
  onInsertPageAfter,
  onDeletePage,
  onRequestSlotFilePicker,
}: A4PagePreviewProps) {
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null)
  const [showCompanyMenu, setShowCompanyMenu] = useState(false)

  const filledCount = page.slots.filter(Boolean).length
  const pageNumLabel = formatPageNumber(pageNumberStyle, pageIndex + 1, totalPages)

  return (
    <section
      className="mx-auto w-full max-w-[1040px]"
      aria-label={`第 ${pageIndex + 1} 页 A4 横向预览`}
    >
      {/* Subtle Page Meta Bar above the paper */}
      <div className="mb-2 flex items-center justify-between px-1 text-xs text-slate-600">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center rounded-md bg-slate-200/80 px-2 py-0.5 font-semibold text-slate-800">
            第 {pageIndex + 1} 页 / 共 {totalPages} 页
          </span>
          <span className="text-slate-500">已填照片 {filledCount} / 6</span>
          {pageIndex === 0 && (
            <span className="rounded bg-[#0f3d66]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#0f3d66]">
              首页抬头模板
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onInsertPageAfter(pageIndex)}
            className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-[#0f3d66]"
          >
            <Plus className="h-3.5 w-3.5" />
            在下方插页
          </button>
          {totalPages > 1 && (
            <button
              type="button"
              onClick={() => onDeletePage(pageIndex)}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-slate-500 shadow-xs ring-1 ring-slate-200 transition hover:bg-red-50 hover:text-red-600 hover:ring-red-200"
              title="删除这一页"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删除页
            </button>
          )}
        </div>
      </div>

      {/* Exact 297mm x 210mm A4 Landscape Paper Sheet */}
      <div className="a4-sheet-container report-paper-font relative w-full overflow-hidden rounded-[4px] bg-white shadow-[0_6px_28px_rgba(15,23,42,0.09)] ring-1 ring-slate-300/80">
        {/* Row 1: Syarikat (starts at marginLeftMm = 12mm, 11pt Regular, no underline) */}
        <div
          className="a4-body-text absolute flex items-center text-black"
          style={{
            left: pctX(A4_LAYOUT.marginLeftMm),
            top: pctY(A4_LAYOUT.syarikatTopMm),
            width: pctX(CONTENT_RIGHT_MM - A4_LAYOUT.marginLeftMm),
            height: pctY(A4_LAYOUT.syarikatHeightMm + 1.5),
          }}
        >
          <span className="shrink-0 whitespace-pre font-normal">Syarikat: </span>
          <div className="relative flex min-w-0 flex-1 items-center">
            <input
              type="text"
              value={page.syarikat}
              onChange={(e) => onUpdateHeader(pageIndex, 'syarikat', e.target.value)}
              placeholder="ABC Enterprise"
              aria-label={`第 ${pageIndex + 1} 页 Syarikat 公司名称`}
              className="w-full min-w-0 rounded bg-transparent px-1 py-0 font-normal text-black outline-none transition hover:bg-slate-100/80 focus:bg-sky-50/70 focus:ring-1 focus:ring-[#0f3d66]/40"
            />
            {companies.length > 0 && (
              <div className="relative ml-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCompanyMenu((v) => !v)}
                  className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[11px] text-slate-600 opacity-75 transition hover:border-slate-300 hover:bg-slate-100 hover:opacity-100"
                  title="选择常用公司"
                >
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showCompanyMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setShowCompanyMenu(false)}
                    />
                    <div className="absolute right-0 z-30 mt-1 w-56 rounded-lg border border-slate-200 bg-white py-1 font-sans text-xs shadow-lg">
                      {companies.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            onUpdateHeader(pageIndex, 'syarikat', c)
                            setShowCompanyMenu(false)
                          }}
                          className="block w-full truncate px-3 py-1.5 text-left text-slate-700 transition hover:bg-slate-100 hover:text-[#0f3d66]"
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Row 3: Lokasi label (fixed 20mm left column) + Lokasi value (aligned at PHOTO_GRID_LEFT_MM = 32mm, Bold + Underline) */}
        <div
          className="a4-body-text absolute flex items-center text-black"
          style={{
            left: pctX(A4_LAYOUT.marginLeftMm),
            top: pctY(A4_LAYOUT.lokasiTopMm),
            width: pctX(A4_LAYOUT.labelColWidthMm),
            height: pctY(A4_LAYOUT.lokasiHeightMm),
          }}
        >
          <span className="font-normal">Lokasi:</span>
        </div>

        <div
          className="a4-body-text absolute flex items-center text-black"
          style={{
            left: pctX(PHOTO_GRID_LEFT_MM),
            top: pctY(A4_LAYOUT.lokasiTopMm),
            width: pctX(PHOTO_GRID_WIDTH_MM),
            height: pctY(A4_LAYOUT.lokasiHeightMm),
          }}
        >
          <input
            type="text"
            value={page.lokasi}
            onChange={(e) => onUpdateHeader(pageIndex, 'lokasi', e.target.value)}
            placeholder="Masukkan nama lokasi (cth: Jalan Contoh 1, Taman Sejahtera)"
            aria-label={`第 ${pageIndex + 1} 页 Lokasi 地点名称`}
            className="w-full rounded bg-transparent px-0 py-0 font-bold text-black underline decoration-black decoration-[1.2px] underline-offset-[2.5px] outline-none placeholder:font-normal placeholder:text-slate-400 placeholder:no-underline hover:bg-slate-100/80 focus:bg-sky-50/70 focus:ring-1 focus:ring-[#0f3d66]/40"
          />
        </div>

        {/* Column Headers: Sebelum, Semasa, Selepas (centered, 11pt Regular + Underline) */}
        {COLUMNS.map((col) => {
          const leftMm =
            PHOTO_GRID_LEFT_MM + col.colIndex * (PHOTO_COL_WIDTH_MM + A4_LAYOUT.photoColGapMm)
          return (
            <div
              key={col.key}
              className="a4-body-text absolute flex items-center justify-center text-black"
              style={{
                left: pctX(leftMm),
                top: pctY(A4_LAYOUT.colHeaderTopMm),
                width: pctX(PHOTO_COL_WIDTH_MM),
                height: pctY(A4_LAYOUT.colHeaderHeightMm),
              }}
            >
              <span className="font-normal underline decoration-black decoration-[1px] underline-offset-[2.5px]">
                {col.label}
              </span>
            </div>
          )
        })}

        {/* 2x3 Photo Slots Grid */}
        {page.slots.map((slot, slotIndex) => {
          const row = Math.floor(slotIndex / 3)
          const col = slotIndex % 3
          const leftMm = PHOTO_GRID_LEFT_MM + col * (PHOTO_COL_WIDTH_MM + A4_LAYOUT.photoColGapMm)
          const topMm = row === 0 ? A4_LAYOUT.photoRow1TopMm : PHOTO_ROW2_TOP_MM
          const url = slot ? photoUrls[slot.id] : undefined
          const { rowNum, colLabel } = getSlotLabel(slotIndex)

          const isSwapOrigin =
            swapSource?.pageIndex === pageIndex && swapSource?.slotIndex === slotIndex
          const isSwapTargetMode = Boolean(swapSource) && !isSwapOrigin
          const isDragActive = dragOverSlot === slotIndex

          return (
            <div
              key={slotIndex}
              onDragOver={(e) => {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'copy'
                if (dragOverSlot !== slotIndex) setDragOverSlot(slotIndex)
              }}
              onDragLeave={() => {
                if (dragOverSlot === slotIndex) setDragOverSlot(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                setDragOverSlot(null)
                const droppedFiles = Array.from(e.dataTransfer.files).filter((f) =>
                  f.type.startsWith('image/'),
                )
                if (droppedFiles.length > 0) {
                  onSelectSlotFiles(pageIndex, slotIndex, droppedFiles)
                }
              }}
              onClick={() => {
                if (isSwapTargetMode) {
                  onSwapClick(pageIndex, slotIndex)
                } else if (!slot) {
                  onRequestSlotFilePicker(pageIndex, slotIndex)
                }
              }}
              className={`group absolute overflow-hidden transition ${
                isSwapOrigin
                  ? 'ring-2 ring-amber-500 ring-offset-1'
                  : isSwapTargetMode
                    ? 'cursor-pointer ring-2 ring-dashed ring-[#0f3d66]/60 hover:bg-[#0f3d66]/5'
                    : isDragActive
                      ? 'bg-sky-50 ring-2 ring-[#0f3d66]'
                      : slot
                        ? 'bg-white ring-1 ring-slate-200/70'
                        : 'cursor-pointer border border-dashed border-slate-300 bg-slate-50/70 hover:border-[#0f3d66]/60 hover:bg-sky-50/40'
              }`}
              style={{
                left: pctX(leftMm),
                top: pctY(topMm),
                width: pctX(PHOTO_COL_WIDTH_MM),
                height: pctY(A4_LAYOUT.photoSlotHeightMm),
              }}
            >
              {slot && url ? (
                <>
                  <PhotoPreviewImg
                    src={url}
                    alt={`第 ${pageIndex + 1} 页 第 ${rowNum} 行 ${colLabel}`}
                    fit={slot.fit}
                    rotation={slot.rotation}
                    aspectRatio={PHOTO_SLOT_ASPECT}
                  />

                  {/* Swap target overlay */}
                  {isSwapTargetMode && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0f3d66]/35 font-sans text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">
                      点击互换到此格
                    </div>
                  )}

                  {/* Swap origin badge */}
                  {isSwapOrigin && (
                    <div className="absolute top-1.5 left-1.5 z-20 rounded bg-amber-500 px-2 py-0.5 font-sans text-[11px] font-semibold text-white shadow">
                      待调换 · 点击目标格
                    </div>
                  )}

                  {/* Hover Action Controls */}
                  {!isSwapTargetMode && (
                    <div
                      className="absolute inset-x-1.5 bottom-1.5 z-20 flex flex-wrap items-center justify-center gap-1 rounded-lg bg-slate-900/78 p-1 font-sans text-[11px] text-white opacity-0 shadow-md backdrop-blur-[2px] transition duration-150 group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFit(pageIndex, slotIndex)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-1 transition hover:bg-white/20"
                        title={
                          slot.fit === 'contain'
                            ? '当前：完整等比显示（点击切换铺满裁切）'
                            : '当前：铺满裁切（点击切换完整显示）'
                        }
                      >
                        {slot.fit === 'contain' ? (
                          <>
                            <Maximize2 className="h-3 w-3" />
                            铺满
                          </>
                        ) : (
                          <>
                            <Minimize2 className="h-3 w-3" />
                            完整
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRotateSlot(pageIndex, slotIndex)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-1 transition hover:bg-white/20"
                        title="顺时针旋转 90°"
                      >
                        <RotateCw className="h-3 w-3" />
                        旋转
                      </button>

                      <button
                        type="button"
                        onClick={() => onSwapClick(pageIndex, slotIndex)}
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-1 transition ${
                          isSwapOrigin ? 'bg-amber-500 text-white' : 'hover:bg-white/20'
                        }`}
                        title="点击后选择另一格互换位置"
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        调换
                      </button>

                      <button
                        type="button"
                        onClick={() => onClearSlot(pageIndex, slotIndex)}
                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-red-200 transition hover:bg-red-500/80 hover:text-white"
                        title="清空此格照片"
                      >
                        <X className="h-3 w-3" />
                        清空
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center font-sans text-slate-400">
                  <ImagePlus className="h-5 w-5 text-slate-400/80 transition group-hover:text-[#0f3d66]" />
                  <span className="text-[11px] font-medium text-slate-500">
                    {isSwapTargetMode
                      ? '点击移动到此空格'
                      : `第 ${rowNum} 行 · ${colLabel}`}
                  </span>
                  {!isSwapTargetMode && (
                    <span className="text-[10px] text-slate-400">点击选图或拖入照片</span>
                  )}
                </div>
              )}
            </div>
          )
        })}

        {/* Bottom-Right Automatic Page Number (9.5pt Regular) */}
        {pageNumLabel && (
          <div
            className="a4-footer-text pointer-events-none absolute text-right font-normal text-black"
            style={{
              right: pctX(A4_LAYOUT.marginRightMm),
              top: pctY(A4_LAYOUT.footerBaselineFromTopMm - 3.6),
            }}
          >
            {pageNumLabel}
          </div>
        )}
      </div>
    </section>
  )
}
