import { CheckCircle2, RotateCcw, Type, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { CustomFontMeta } from '../types/report'

interface FontSettingsModalProps {
  open: boolean
  fontMeta: CustomFontMeta
  onClose: () => void
  onUploadFont: (slot: 'regular' | 'bold', file: File) => Promise<void>
  onResetFont: (slot: 'regular' | 'bold') => Promise<void>
}

export function FontSettingsModal({
  open,
  fontMeta,
  onClose,
  onUploadFont,
  onResetFont,
}: FontSettingsModalProps) {
  const regularInputRef = useRef<HTMLInputElement>(null)
  const boldInputRef = useRef<HTMLInputElement>(null)
  const [busySlot, setBusySlot] = useState<'regular' | 'bold' | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (!open) return null

  const handleFile = async (slot: 'regular' | 'bold', file: File | undefined) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.ttf')) {
      setErrorMsg('请选择标准 .ttf 字体文件（例如 Windows 字体目录中的 calibril.ttf）')
      return
    }
    setErrorMsg(null)
    setBusySlot(slot)
    try {
      await onUploadFont(slot, file)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '字体文件加载失败，请确认文件未损坏')
    } finally {
      setBusySlot(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="font-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f3d66]/10 text-[#0f3d66]">
              <Type className="h-5 w-5" />
            </div>
            <div>
              <h2 id="font-modal-title" className="text-base font-semibold text-slate-900">
                报告字体设置（纯本地离线）
              </h2>
              <p className="text-xs text-slate-500">
                默认内置开源 Carlito 字体（与 Calibri 字符宽度 100% 兼容）
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="关闭弹窗"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-200/80">
            如需使用 Windows 原版 <strong>Calibri Light</strong>，可直接从本机选取{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800 ring-1 ring-slate-200">
              calibril.ttf
            </code>
            。字体文件仅保存在您浏览器的本地 IndexedDB 中，生成 PDF 时优先嵌入。
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Regular / Light font slot */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  正文 / 细体字体（Syarikat、Lokasi:、标题、页码）
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs">
                  {fontMeta.regularName ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      已加载自定义字体：{fontMeta.regularName}
                    </span>
                  ) : (
                    <span className="text-slate-500">当前使用默认内置：Carlito-Regular.ttf</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={regularInputRef}
                  type="file"
                  accept=".ttf"
                  className="hidden"
                  onChange={(e) => {
                    void handleFile('regular', e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  disabled={busySlot !== null}
                  onClick={() => regularInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d66] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#155286] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {busySlot === 'regular' ? '加载中...' : '加载本地自定义字体 (.ttf)'}
                </button>
                {fontMeta.regularName && (
                  <button
                    type="button"
                    onClick={() => void onResetFont('regular')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    恢复默认
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Bold font slot */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  加粗字体（Lokasi 地点名称，可选）
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs">
                  {fontMeta.boldName ? (
                    <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      已加载自定义粗体：{fontMeta.boldName}
                    </span>
                  ) : (
                    <span className="text-slate-500">当前使用默认内置：Carlito-Bold.ttf</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={boldInputRef}
                  type="file"
                  accept=".ttf"
                  className="hidden"
                  onChange={(e) => {
                    void handleFile('bold', e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  disabled={busySlot !== null}
                  onClick={() => boldInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {busySlot === 'bold' ? '加载中...' : '加载粗体 (.ttf)'}
                </button>
                {fontMeta.boldName && (
                  <button
                    type="button"
                    onClick={() => void onResetFont('bold')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    恢复默认
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
