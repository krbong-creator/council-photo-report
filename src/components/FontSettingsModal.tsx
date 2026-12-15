import { CheckCircle2, RotateCcw, ShieldCheck, Type, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { CustomFontMeta, PdfFontMode } from '../types/report'

interface FontSettingsModalProps {
  open: boolean
  fontMeta: CustomFontMeta
  pdfFontMode: PdfFontMode
  onClose: () => void
  onChangePdfFontMode: (mode: PdfFontMode) => void
  onUploadFont: (slot: 'regular' | 'bold', file: File) => Promise<void>
  onResetFont: (slot: 'regular' | 'bold') => Promise<void>
}

export function FontSettingsModal({
  open,
  fontMeta,
  pdfFontMode,
  onClose,
  onChangePdfFontMode,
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
      setErrorMsg('请选择标准未压缩的 .ttf 字体文件（例如 Windows 字体目录中的 calibril.ttf）')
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
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f3d66]/10 text-[#0f3d66]">
              <Type className="h-5 w-5" />
            </div>
            <div>
              <h2 id="font-modal-title" className="text-base font-semibold text-slate-900">
                PDF 字体设置（纯本地离线）
              </h2>
              <p className="text-xs text-slate-500">
                已关闭字体子集化（subset: false），兼容 iPhone / iOS PDFKit 预览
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
          {/* PDF Font Mode Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              PDF 导出字体引擎
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                id="btn-font-mode-ttf"
                type="button"
                onClick={() => onChangePdfFontMode('ttf')}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  pdfFontMode === 'ttf'
                    ? 'border-[#0f3d66] bg-[#0f3d66]/[0.04] ring-1 ring-[#0f3d66]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    pdfFontMode === 'ttf'
                      ? 'border-[#0f3d66] bg-[#0f3d66]'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {pdfFontMode === 'ttf' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <span>Carlito / 自定义 TTF（1:1 复刻版式）</span>
                    <span className="rounded bg-[#0f3d66]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#0f3d66]">
                      默认推荐
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    完整嵌入标准 TrueType（.ttf）字体且关闭子集化，精确还原 Calibri Light 细体观感，解决 iPhone 丢字问题。
                  </p>
                </div>
              </button>

              <button
                id="btn-font-mode-standard"
                type="button"
                onClick={() => onChangePdfFontMode('standard')}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  pdfFontMode === 'standard'
                    ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    pdfFontMode === 'standard'
                      ? 'border-emerald-600 bg-emerald-600'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {pdfFontMode === 'standard' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <span>PDF 原生标准字体（Helvetica / HelveticaBold）</span>
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      <ShieldCheck className="h-3 w-3" />
                      100% 防丢字备用
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    零字体文件嵌入、导出体积更小，适用于任何极端设备或老旧手机，保证 100% 不丢字。
                  </p>
                </div>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Custom TTF Management (applies in TTF mode) */}
          <div className={`space-y-3 transition ${pdfFontMode === 'standard' ? 'opacity-60' : ''}`}>
            <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-200/80">
              {pdfFontMode === 'standard' ? (
                <span>
                  当前已切换为 <strong>PDF 原生标准字体模式</strong>；下方自定义 .ttf 设置将在切回「Carlito / 自定义 TTF」模式后生效。
                </span>
              ) : (
                <span>
                  如需使用 Windows 原版 <strong>Calibri Light</strong>，可直接从本机选取{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800 ring-1 ring-slate-200">
                    calibril.ttf
                  </code>
                  （仅存本地 IndexedDB，导出 PDF 时完整嵌入）。
                </span>
              )}
            </div>

            {/* Regular / Light font slot */}
            <div className="rounded-xl border border-slate-200 p-3.5">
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
                      <span className="text-slate-500">当前默认内置：Carlito-Regular.ttf</span>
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
                    {busySlot === 'regular' ? '校验中...' : '加载本地自定义字体 (.ttf)'}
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
            <div className="rounded-xl border border-slate-200 p-3.5">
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
                      <span className="text-slate-500">当前默认内置：Carlito-Bold.ttf</span>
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
                    {busySlot === 'bold' ? '校验中...' : '加载粗体 (.ttf)'}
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
    </div>
  )
}
