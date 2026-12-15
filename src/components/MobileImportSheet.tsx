import {
  CopyCheck,
  Eraser,
  FolderUp,
  Layers,
  Plus,
  X,
} from 'lucide-react'
import type { ColumnKey } from '../types/report'

interface MobileImportSheetProps {
  open: boolean
  onClose: () => void
  onBatchAll: () => void
  onBatchColumn: (col: ColumnKey) => void
  onAddPage: () => void
  onSyncHeader: () => void
  onCleanEmptyPages: () => void
}

export function MobileImportSheet({
  open,
  onClose,
  onBatchAll,
  onBatchColumn,
  onAddPage,
  onSyncHeader,
  onCleanEmptyPages,
}: MobileImportSheetProps) {
  if (!open) return null

  const runAndClose = (fn: () => void) => {
    onClose()
    fn()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-slate-900/45 backdrop-blur-[1px] md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="批量选图与页面操作"
      onClick={onClose}
    >
      <div
        className="w-full rounded-t-2xl bg-white px-4 pt-3 pb-6 shadow-2xl"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">批量选图与页面整理</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 active:bg-slate-100"
            aria-label="关闭菜单"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => runAndClose(onBatchAll)}
            className="flex w-full items-center gap-3 rounded-xl bg-[#0f3d66] px-4 py-3.5 text-left text-white active:bg-[#155286]"
          >
            <FolderUp className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-semibold">整批导入照片（自动每 6 张分页）</div>
              <div className="text-xs text-sky-100/90">按文件名排序，自动继承第 1 页抬头</div>
            </div>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => runAndClose(() => onBatchColumn('sebelum'))}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-3 text-xs font-semibold text-slate-700 active:bg-slate-200/70"
            >
              <Layers className="h-4 w-4 text-slate-500" />
              <span>批量 Sebelum</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => onBatchColumn('semasa'))}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-3 text-xs font-semibold text-sky-800 active:bg-sky-100"
            >
              <Layers className="h-4 w-4 text-sky-600" />
              <span>批量 Semasa</span>
            </button>
            <button
              type="button"
              onClick={() => runAndClose(() => onBatchColumn('selepas'))}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-3 text-xs font-semibold text-emerald-800 active:bg-emerald-100"
            >
              <Layers className="h-4 w-4 text-emerald-600" />
              <span>批量 Selepas</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => runAndClose(onAddPage)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-medium text-slate-700 active:bg-slate-100"
            >
              <Plus className="h-4 w-4" />
              新增一页
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onSyncHeader)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-medium text-slate-700 active:bg-slate-100"
            >
              <CopyCheck className="h-4 w-4" />
              同步抬头
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onCleanEmptyPages)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-medium text-slate-700 active:bg-slate-100"
            >
              <Eraser className="h-4 w-4" />
              清空白页
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
