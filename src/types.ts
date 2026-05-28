export interface LineRecord {
  ts: number
  h: string
}

export interface FileData {
  fileId: string
  updatedAt: number
  revision: number
  lineOrder: string[]
  lineData: Record<string, LineRecord>
}

export interface TimestampData {
  version: number
  files: Record<string, FileData>
}
