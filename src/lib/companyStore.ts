import { DEFAULT_COMPANY_NAME } from '../constants/layout'

const STORAGE_KEY = 'council_report_saved_companies_v1'

export function loadSavedCompanies(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return [DEFAULT_COMPANY_NAME]
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [DEFAULT_COMPANY_NAME]
    const cleaned = parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim())
    return cleaned.length > 0 ? Array.from(new Set(cleaned)) : [DEFAULT_COMPANY_NAME]
  } catch {
    return [DEFAULT_COMPANY_NAME]
  }
}

export function saveCompanies(companies: string[]): string[] {
  const cleaned = Array.from(
    new Set(companies.map((c) => c.trim()).filter((c) => c.length > 0)),
  )
  const next = cleaned.length > 0 ? cleaned : [DEFAULT_COMPANY_NAME]
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch (err) {
    console.warn('保存常用公司列表失败', err)
  }
  return next
}
