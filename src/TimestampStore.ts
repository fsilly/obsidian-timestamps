import { Plugin } from "obsidian"
import type { TimestampData, FileData } from "./types"

export class TimestampStore {
  private data: TimestampData
  private dirty = false
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private readonly saveDelay = 2000
  private plugin: Plugin

  constructor(plugin: Plugin, initialData: TimestampData | null) {
    this.plugin = plugin
    this.data = initialData ?? { version: 1, files: {} }
  }

  getFileData(filePath: string): FileData | undefined {
    return this.data.files[filePath]
  }

  setFileData(filePath: string, data: FileData): void {
    this.data.files[filePath] = data
    this.markDirty()
  }

  removeFile(filePath: string): void {
    delete this.data.files[filePath]
    this.markDirty()
  }

  private markDirty(): void {
    if (this.dirty) return
    this.dirty = true
    this.scheduleSave()
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => this.flush(), this.saveDelay)
  }

  async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    if (!this.dirty) return
    this.dirty = false
    try {
      await this.plugin.saveData(this.data)
    } catch (e) {
      console.error("TimestampStore: save failed", e)
      this.dirty = true
    }
  }
}
