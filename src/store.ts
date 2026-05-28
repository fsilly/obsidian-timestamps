import { App } from 'obsidian'
import { VaultStore, FileEntry, FileState, CURRENT_VERSION } from './types'
import { generateId } from './utils'

export class Store {
  data: VaultStore
  private filePath: string
  debug = false

  constructor(pluginDir: string) {
    this.data = {
      version: CURRENT_VERSION,
      files: {},
    }
    const dir = pluginDir.replace(/\/+$/, '')
    this.filePath = dir + '/timestamps.json'
  }

  async load(app: App): Promise<void> {
    const exists = await app.vault.adapter.exists(this.filePath)
    if (this.debug) {
      console.log('[timestamps] store: load from', this.filePath, '— exists:', exists)
    }
    if (exists) {
      const content = await app.vault.adapter.read(this.filePath)
      this.data = JSON.parse(content)
      if (this.debug) {
        const fileCount = Object.keys(this.data.files).length
        console.log('[timestamps] store: loaded', fileCount, 'file entries')
      }
    }
  }

  async save(app: App, context?: string): Promise<void> {
    const fileCount = Object.keys(this.data.files).length
    if (this.debug) {
      console.log('[timestamps] store: save to', this.filePath, `(${fileCount} files)`, context ? `[${context}]` : '')
    }
    const content = JSON.stringify(this.data, null, 2)
    await app.vault.adapter.write(this.filePath, content)
  }

  getOrCreateEntry(path: string): FileEntry {
    if (!this.data.files[path]) {
      const fid = generateId('f')
      const empty: FileState = {
        fileId: fid,
        updatedAt: Date.now(),
        revision: 0,
        head: null,
        lines: {},
      }
      this.data.files[path] = { staged: { ...empty }, committed: { ...empty } }
      if (this.debug) {
        console.log('[timestamps] store: created new entry for', path)
      }
    }
    return this.data.files[path]
  }
}
