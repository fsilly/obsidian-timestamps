export interface LineNode {
  text: string
  ts: number
  hash: string
  prev: string | null
  next: string | null
}

export interface FileState {
  fileId: string
  updatedAt: number
  revision: number
  head: string | null
  lines: Record<string, LineNode>
}

export interface FileEntry {
  staged: FileState
  committed: FileState
}

export interface VaultStore {
  version: number
  files: Record<string, FileEntry>
}

export interface PluginSettings {
  debounceMs: number
  debug: boolean
  locale: string
}

export const DEFAULT_SETTINGS: PluginSettings = {
  debounceMs: 2000,
  debug: false,
  locale: '',
}

export const CURRENT_VERSION = 1
