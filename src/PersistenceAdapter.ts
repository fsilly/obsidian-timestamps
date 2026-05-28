import { get, set, del } from 'idb-keyval'
import type { FileMetadata, PersistenceAdapter } from './types'

const STORE_PREFIX = 'obsidian-timestamps:'

export class IDBPersistenceAdapter implements PersistenceAdapter {
  async load(key: string): Promise<FileMetadata | null> {
    const data = await get<FileMetadata>(STORE_PREFIX + key)
    return data ?? null
  }

  async save(key: string, data: FileMetadata): Promise<void> {
    await set(STORE_PREFIX + key, data)
  }

  async delete(key: string): Promise<void> {
    await del(STORE_PREFIX + key)
  }
}
