import {
  ArrowLeftRight,
  Camera,
  Maximize2,
  Minimize2,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react'
import { PHOTO_SLOT_ASPECT, getSlotLabel } from '../constants/layout'
import type { ReportPage, SwapSelection } from '../types/report'
import { PhotoPreviewImg } from './PhotoPreviewImg'

interface MobilePageStreamProps {
  pages: ReportPage[]
  companies: string[]
  photoUrls: Record<string, string>
  swapSource: SwapSelection | null
  onUpdateHeader: (pageIndex: number, field: 'syarikat' | 'lokasi', value: string) => void
  onToggleFit: (pageIndex: number, slotIndex: number) => void
  onRotateSlot: (pageIndex: number, slotIndex: number) => void
  onClearSlot: (pageIndex: number, slotIndex: number) => void
  onSwapClick: (pageIndex: number, slotIndex: number) => void
  onInsertPageAfter: (pageIndex: number) => void
  onDeletePage: (pageIndex: number) => void
  onRequestSlotFilePicker: (pageIndex: number, slotIndex: number) => void
}

const COL_BADGE_STYLES: Record<string, string> = {
  sebelum: 'bg-slate-100 text-slate-700 ring-slate-200',
  semasa: 'bg-sky-50 text-sky-800 ring-sky-200',
  selepas: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
}

export function MobilePageStream({
  pages,
  companies,
  photoUrls,
  swapSource,
  onUpdateHeader,
  onToggleFit,
  onRotateSlot,
  onClearSlot,
  onSwapClick,
  onInsertPageAfter,
  onDeletePage,
  onRequestSlotFilePicker,
}: MobilePageStreamProps) {
  return (
    <div className="space-y-5 pb-28">
      {pages.map((page, pageIndex) => {
        const filledCount = page.slots.filter(Boolean).length
        return (
          <section
            key={page.id}
            className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/90"
            aria-label={`第 ${pageIndex + 1} 页`}
          >
            {/* Page Header Card */}
            <div className="border-b border-slate-100 bg-slate-50/90 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#0f3d66] px-2 py-0.5 text-xs font-semibold text-white">
                    Page {pageIndex + 1} / {pages.length}
                  </span>
                  <span className="text-xs text-slate-500">已填 {filledCount} / 6 张</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInsertPageAfter(pageIndex)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 active:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    插页
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeletePage(pageIndex)}
                      className="rounded-lg bg-white p-1.5 text-slate-500 ring-1 ring-slate-200 active:bg-red-50 active:text-red-600"
                      aria-label={`删除第 ${pageIndex + 1} 页`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Editable Syarikat & Lokasi fields */}
              <div className="mt-3 space-y-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Syarikat（公司名称）
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={page.syarikat}
                      onChange={(e) => onUpdateHeader(pageIndex, 'syarikat', e.target.value)}
                      placeholder="ABC Enterprise"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f3d66] focus:ring-2 focus:ring-[#0f3d66]/15"
                    />
                    {companies.length > 1 && (
                      <select
                        value={companies.includes(page.syarikat) ? page.syarikat : ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            onUpdateHeader(pageIndex, 'syarikat', e.target.value)
                          }
                        }}
                        aria-label="选择常用公司"
                        className="w-24 shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-700 outline-none"
                      >
                        <option value="">常用...</option>
                        {companies.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">
                    Lokasi（地点名称 · 加粗下划线）
                  </label>
                  <input
                    type="text"
                    value={page.lokasi}
                    onChange={(e) => onUpdateHeader(pageIndex, 'lokasi', e.target.value)}
                    placeholder="例如：Jalan Contoh 1, Taman Sejahtera"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-[#0f3d66] focus:ring-2 focus:ring-[#0f3d66]/15"
                  />
                </div>
              </div>
            </div>

            {/* 6 Vertical Photo Cards */}
            <div className="grid grid-cols-1 gap-3 p-3.5">
              {page.slots.map((slot, slotIndex) => {
                const { rowNum, colLabel, colKey } = getSlotLabel(slotIndex)
                const url = slot ? photoUrls[slot.id] : undefined
                const isSwapOrigin =
                  swapSource?.pageIndex === pageIndex && swapSource?.slotIndex === slotIndex
                const isSwapTargetMode = Boolean(swapSource) && !isSwapOrigin

                return (
                  <div
                    key={slotIndex}
                    className={`overflow-hidden rounded-xl border transition ${
                      isSwapOrigin
                        ? 'border-amber-500 bg-amber-50/40 ring-2 ring-amber-400/40'
                        : isSwapTargetMode
                          ? 'border-dashed border-[#0f3d66] bg-sky-50/40'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    {/* Card Header Label */}
                    <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <span className="text-slate-400">Page {pageIndex + 1}</span>
                        <span>·</span>
                        <span>第 {rowNum} 行</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${COL_BADGE_STYLES[colKey]}`}
                        >
                          {colLabel}
                        </span>
                      </div>
                      {slot && (
                        <span className="text-[11px] text-slate-400">
                          {slot.fit === 'contain' ? '完整显示' : '铺满裁切'}
                          {slot.rotation ? ` · ${slot.rotation}°` : ''}
                        </span>
                      )}
                    </div>

                    {/* Photo Area or Tap-to-Select Trigger */}
                    {slot && url ? (
                      <>
                        <div
                          className="relative w-full overflow-hidden bg-slate-100"
                          style={{ aspectRatio: `${PHOTO_SLOT_ASPECT}` }}
                          onClick={() => {
                            if (isSwapTargetMode) {
                              onSwapClick(pageIndex, slotIndex)
                            }
                          }}
                        >
                          <PhotoPreviewImg
                            src={url}
                            alt={`Page ${pageIndex + 1} 第 ${rowNum} 行 ${colLabel}`}
                            fit={slot.fit}
                            rotation={slot.rotation}
                            aspectRatio={PHOTO_SLOT_ASPECT}
                          />
                          {isSwapTargetMode && (
                            <div className="absolute inset-0 flex items-center justify-center bg-[#0f3d66]/55 text-sm font-semibold text-white">
                              点击互换到此位置
                            </div>
                          )}
                        </div>

                        {/* Large touch-friendly action row */}
                        <div className="grid grid-cols-4 divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-700">
                          <button
                            type="button"
                            onClick={() => onToggleFit(pageIndex, slotIndex)}
                            className="flex items-center justify-center gap-1 py-2.5 active:bg-slate-200/70"
                          >
                            {slot.fit === 'contain' ? (
                              <>
                                <Maximize2 className="h-3.5 w-3.5 text-slate-500" />
                                铺满
                              </>
                            ) : (
                              <>
                                <Minimize2 className="h-3.5 w-3.5 text-[#0f3d66]" />
                                完整
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onRotateSlot(pageIndex, slotIndex)}
                            className="flex items-center justify-center gap-1 py-2.5 active:bg-slate-200/70"
                          >
                            <RotateCw className="h-3.5 w-3.5 text-slate-500" />
                            旋转
                          </button>

                          <button
                            type="button"
                            onClick={() => onSwapClick(pageIndex, slotIndex)}
                            className={`flex items-center justify-center gap-1 py-2.5 ${
                              isSwapOrigin
                                ? 'bg-amber-500 text-white'
                                : 'active:bg-slate-200/70'
                            }`}
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            {isSwapOrigin ? '取消' : '调换'}
                          </button>

                          <button
                            type="button"
                            onClick={() => onClearSlot(pageIndex, slotIndex)}
                            className="flex items-center justify-center gap-1 py-2.5 text-red-600 active:bg-red-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            清空
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (isSwapTargetMode) {
                            onSwapClick(pageIndex, slotIndex)
                          } else {
                            onRequestSlotFilePicker(pageIndex, slotIndex)
                          }
                        }}
                        className="flex w-full flex-col items-center justify-center gap-2 py-8 text-center transition active:bg-slate-100"
                      >
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-[#0f3d66]">
                          <Camera className="h-5 w-5" />
                        </div>
                        <div className="text-sm font-medium text-slate-700">
                          {isSwapTargetMode
                            ? '点击移动到此空格'
                            : '点击从相册选图或拍照'}
                        </div>
                        {!isSwapTargetMode && (
                          <div className="text-xs text-slate-400">
                            支持多选，自动顺次填入后续空格
                          </div>
                        )}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
