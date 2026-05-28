import type { RangeSet } from '@codemirror/state'
import type { Decoration } from '@codemirror/view'

export type LineMetadata = {
  updatedAt: number
  contentHash?: string
}

export type FileMetadata = {
  version: 1
  fileHash: string
  lines: Record<string, LineMetadata>
}

export interface PersistenceAdapter {
  load(key: string): Promise<FileMetadata | null>
  save(key: string, data: FileMetadata): Promise<void>
}

export interface TimestampSettings {
  enabled: boolean
  relativeTime: boolean
  debounceMs: number
  granularity: 'line' | 'paragraph'
  ignoreWhitespace: boolean
}

export const DEFAULT_SETTINGS: TimestampSettings = {
  enabled: true,
  relativeTime: true,
  debounceMs: 2000,
  granularity: 'line',
  ignoreWhitespace: true,
}

export type DecorationSet = RangeSet<Decoration>
