import { App } from 'obsidian'
import { VaultStore, FileEntry, FileState, CURRENT_VERSION } from './types'
import { generateId } from './utils'

export class Store {
  data: VaultStore
  private filePath: string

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
    if (exists) {
      const content = await app.vault.adapter.read(this.filePath)
      this.data = JSON.parse(content)
    }
  }

  async save(app: App): Promise<void> {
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
    }
    return this.data.files[path]
  }
}
