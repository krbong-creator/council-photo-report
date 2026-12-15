import { Building2, Check, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'

interface CompanyManagerModalProps {
  open: boolean
  companies: string[]
  currentCompany: string
  onClose: () => void
  onSaveCompanies: (next: string[]) => void
  onApplyCompanyToAll: (company: string) => void
}

export function CompanyManagerModal({
  open,
  companies,
  currentCompany,
  onClose,
  onSaveCompanies,
  onApplyCompanyToAll,
}: CompanyManagerModalProps) {
  const [newName, setNewName] = useState('')

  if (!open) return null

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return
    if (!companies.includes(trimmed)) {
      onSaveCompanies([...companies, trimmed])
    }
    setNewName('')
  }

  const handleRemove = (target: string) => {
    const remaining = companies.filter((c) => c !== target)
    onSaveCompanies(remaining)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f3d66]/10 text-[#0f3d66]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="company-modal-title" className="text-base font-semibold text-slate-900">
                常用公司管理
              </h2>
              <p className="text-xs text-slate-500">仅保存在当前设备的浏览器本地，绝不上传</p>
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

        <div className="p-5">
          <form onSubmit={handleAdd} className="mb-4 flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="输入公司名称，例如：ABC Enterprise"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#0f3d66] focus:ring-2 focus:ring-[#0f3d66]/15"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0f3d66] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#155286] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              添加
            </button>
          </form>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-0.5">
            {companies.map((company) => {
              const isCurrent = company === currentCompany
              return (
                <div
                  key={company}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 transition ${
                    isCurrent
                      ? 'border-[#0f3d66]/40 bg-[#0f3d66]/[0.04]'
                      : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <span className="truncate text-sm font-medium text-slate-800">{company}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyCompanyToAll(company)
                        onClose()
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-[#0f3d66] ring-1 ring-slate-200 transition hover:bg-[#0f3d66] hover:text-white hover:ring-[#0f3d66]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      应用到全部页
                    </button>
                    {companies.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemove(company)}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="删除该公司"
                        aria-label={`删除 ${company}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
