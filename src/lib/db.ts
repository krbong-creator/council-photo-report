import type { CustomFontMeta, ReportDraft } from '../types/report'

const DB_NAME = 'council_photo_report_local_db'
const DB_VERSION = 1

const STORE_PHOTOS = 'photos'
const STORE_DRAFT = 'draft'
const STORE_FONTS = 'fonts'

export interface StoredPhotoRecord {
  id: string
  blob: Blob
  width: number
  height: number
  createdAt: number
}

export interface StoredFontRecord {
  key: 'regular' | 'bold'
  name: string
  data: ArrayBuffer
  updatedAt: number
}

let dbPromise: Promise<IDBDatabase> | null = null

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(STORE_DRAFT)) {
        db.createObjectStore(STORE_DRAFT, { keyPath: 'key' })
      }
      if (!db.objectStoreNames.contains(STORE_FONTS)) {
        db.createObjectStore(STORE_FONTS, { keyPath: 'key' })
      }
    }

    request.onsuccess = () => {
      resolve(request.result)
    }

    request.onerror = () => {
      dbPromise = null
      reject(request.error ?? new Error('无法打开本地 IndexedDB 数据库'))
    }
  })

  return dbPromise
}

function runTransaction<T>(
  storeNames: string | string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode)
        let reqResult: T | undefined

        try {
          const req = executor(tx)
          if (req) {
            req.onsuccess = () => {
              reqResult = req.result
            }
            req.onerror = () => {
              reject(req.error ?? new Error('IndexedDB 请求失败'))
            }
          }
        } catch (err) {
          reject(err)
          return
        }

        tx.oncomplete = () => {
          resolve(reqResult as T)
        }
        tx.onerror = () => {
          reject(tx.error ?? new Error('IndexedDB 事务失败'))
        }
        tx.onabort = () => {
          reject(tx.error ?? new Error('IndexedDB 事务中止'))
        }
      }),
  )
}

export async function savePhotoBlob(record: StoredPhotoRecord): Promise<void> {
  await runTransaction(STORE_PHOTOS, 'readwrite', (tx) => {
    tx.objectStore(STORE_PHOTOS).put(record)
  })
}

export async function getPhotoBlob(id: string): Promise<StoredPhotoRecord | undefined> {
  return runTransaction<StoredPhotoRecord | undefined>(STORE_PHOTOS, 'readonly', (tx) =>
    tx.objectStore(STORE_PHOTOS).get(id),
  )
}

export async function deletePhotoBlob(id: string): Promise<void> {
  await runTransaction(STORE_PHOTOS, 'readwrite', (tx) => {
    tx.objectStore(STORE_PHOTOS).delete(id)
  })
}

export async function deletePhotoBlobs(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await runTransaction(STORE_PHOTOS, 'readwrite', (tx) => {
    const store = tx.objectStore(STORE_PHOTOS)
    for (const id of ids) {
      store.delete(id)
    }
  })
}

export async function saveDraft(draft: ReportDraft): Promise<void> {
  await runTransaction(STORE_DRAFT, 'readwrite', (tx) => {
    tx.objectStore(STORE_DRAFT).put({ key: 'current', data: draft })
  })
}

export async function loadDraft(): Promise<ReportDraft | null> {
  const row = await runTransaction<{ key: string; data: ReportDraft } | undefined>(
    STORE_DRAFT,
    'readonly',
    (tx) => tx.objectStore(STORE_DRAFT).get('current'),
  )
  return row?.data ?? null
}

export async function clearAllPhotosAndDraft(): Promise<void> {
  await runTransaction([STORE_PHOTOS, STORE_DRAFT], 'readwrite', (tx) => {
    tx.objectStore(STORE_PHOTOS).clear()
    tx.objectStore(STORE_DRAFT).clear()
  })
}

export async function saveCustomFont(
  key: 'regular' | 'bold',
  name: string,
  data: ArrayBuffer,
): Promise<void> {
  const record: StoredFontRecord = {
    key,
    name,
    data,
    updatedAt: Date.now(),
  }
  await runTransaction(STORE_FONTS, 'readwrite', (tx) => {
    tx.objectStore(STORE_FONTS).put(record)
  })
}

export async function getCustomFont(key: 'regular' | 'bold'): Promise<StoredFontRecord | undefined> {
  return runTransaction<StoredFontRecord | undefined>(STORE_FONTS, 'readonly', (tx) =>
    tx.objectStore(STORE_FONTS).get(key),
  )
}

export async function deleteCustomFont(key: 'regular' | 'bold'): Promise<void> {
  await runTransaction(STORE_FONTS, 'readwrite', (tx) => {
    tx.objectStore(STORE_FONTS).delete(key)
  })
}

export async function getCustomFontMeta(): Promise<CustomFontMeta> {
  const [regular, bold] = await Promise.all([getCustomFont('regular'), getCustomFont('bold')])
  return {
    regularName: regular?.name ?? null,
    boldName: bold?.name ?? null,
  }
}
