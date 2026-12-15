import { AlertTriangle, Trash2, X } from 'lucide-react'

interface ConfirmClearModalProps {
  open: boolean
  photoCount: number
  pageCount: number
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmClearModal({
  open,
  photoCount,
  pageCount,
  onCancel,
  onConfirm,
}: ConfirmClearModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-start justify-between px-5 pt-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="clear-modal-title" className="text-base font-semibold text-slate-900">
                确认清空全部照片与草稿？
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">隐私清理操作，清除后不可恢复</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="取消"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-4 text-sm leading-relaxed text-slate-600">
          将从本机浏览器数据库（IndexedDB）中彻底清除当前{' '}
          <strong className="text-slate-900">{pageCount} 页</strong> 草稿和全部{' '}
          <strong className="text-slate-900">{photoCount} 张</strong> 照片缓存，并释放所有内存。
          <span className="mt-1.5 block text-xs text-slate-500">
            注：您保存的「常用公司列表」与「自定义字体」将予以保留，方便下次继续使用。
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
          >
            <Trash2 className="h-4 w-4" />
            立即彻底清空
          </button>
        </div>
      </div>
    </div>
  )
}
