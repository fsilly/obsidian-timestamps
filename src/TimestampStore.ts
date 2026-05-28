import type { PersistenceAdapter, FileMetadata, LineMetadata } from './types'

export class TimestampStore {
  private cache = new Map<string, Map<string, LineMetadata>>()
  private dirtyFiles = new Set<string>()
  private saveTimeout: ReturnType<typeof setTimeout> | null = null
  private debounceMs: number

  constructor(private adapter: PersistenceAdapter, debounceMs = 2000) {
    this.debounceMs = debounceMs
  }

  async loadFile(filePath: string): Promise<Map<string, LineMetadata>> {
    const existing = this.cache.get(filePath)
    if (existing) return existing

    const persisted = await this.adapter.load(filePath)
    const lines = new Map(Object.entries(persisted?.lines ?? {}))
    this.cache.set(filePath, lines)
    return lines
  }

  getLineMetadataSync(filePath: string, lineId: string): LineMetadata | undefined {
    const file = this.cache.get(filePath)
    return file?.get(lineId)
  }

  touchLine(filePath: string, lineId: string, timestamp?: number): void {
    let file = this.cache.get(filePath)
    if (!file) {
      file = new Map()
      this.cache.set(filePath, file)
    }
    const now = timestamp ?? Date.now()
    const existing = file.get(lineId)
    file.set(lineId, {
      updatedAt: now,
      contentHash: existing?.contentHash,
    })
    this.markDirty(filePath)
  }

  removeLine(filePath: string, lineId: string): void {
    const file = this.cache.get(filePath)
    if (file) {
      file.delete(lineId)
      this.markDirty(filePath)
    }
  }

  unloadFile(filePath: string): void {
    this.cache.delete(filePath)
    this.dirtyFiles.delete(filePath)
  }

  private markDirty(filePath: string): void {
    this.dirtyFiles.add(filePath)
    this.scheduleSave()
  }

  private scheduleSave(): void {
    if (this.saveTimeout) clearTimeout(this.saveTimeout)
    this.saveTimeout = setTimeout(() => this.flush(), this.debounceMs)
  }

  flush(): Promise<void> {
    return this.flushNow()
  }

  private async flushNow(): Promise<void> {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout)
      this.saveTimeout = null
    }
    if (this.dirtyFiles.size === 0) return

    const files = Array.from(this.dirtyFiles)
    this.dirtyFiles.clear()

    await Promise.all(files.map(async (filePath) => {
      const lines = this.cache.get(filePath)
      if (!lines) return
      const metadata: FileMetadata = {
        version: 1,
        fileHash: '',
        lines: Object.fromEntries(lines),
      }
      await this.adapter.save(filePath, metadata)
    }))
  }

  getLineCount(filePath: string): number {
    return this.cache.get(filePath)?.size ?? 0
  }
}
