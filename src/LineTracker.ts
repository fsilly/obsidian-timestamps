import { EditorState, Transaction } from "@codemirror/state"
import type { FileData } from "./types"

let idCounter = 0

export function generateLineId(): string {
  return `l_${++idCounter}_${Date.now().toString(36)}`
}

export function generateFileId(): string {
  return `f_${Date.now().toString(36)}_${(Math.random() * 46656).toString(36).slice(0, 4)}`
}

function hashContent(text: string): string {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    hash = ((hash << 5) - hash) + c
    hash |= 0
  }
  return (hash >>> 0).toString(36)
}

function countNewlines(s: string): number {
  let count = 0
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) === 10) count++
  }
  return count
}

export interface ReconcileResult {
  fileData: FileData
  changedLineIds: string[]
}

export function initFileData(state: EditorState): ReconcileResult {
  const now = Date.now()
  const lineCount = state.doc.lines
  const lineOrder: string[] = new Array(lineCount)
  const lineData: Record<string, { ts: number; h: string }> = {}
  const changedLineIds: string[] = new Array(lineCount)

  for (let i = 0; i < lineCount; i++) {
    const id = generateLineId()
    const line = state.doc.line(i + 1)
    lineOrder[i] = id
    lineData[id] = { ts: now, h: hashContent(line.text) }
    changedLineIds[i] = id
  }

  return {
    fileData: {
      fileId: generateFileId(),
      updatedAt: now,
      revision: 1,
      lineOrder,
      lineData,
    },
    changedLineIds,
  }
}

export function reconcile(
  oldState: EditorState,
  newState: EditorState,
  transaction: Transaction,
  oldFileData: FileData,
  now: number,
): ReconcileResult {
  const changes = transaction.changes
  const oldDoc = oldState.doc
  const newDoc = newState.doc

  const lineOrder = oldFileData.lineOrder.slice()
  const lineData: Record<string, { ts: number; h: string }> = Object.create(null)
  for (const key of Object.keys(oldFileData.lineData)) {
    lineData[key] = { ...oldFileData.lineData[key] }
  }

  const changedLineSet = new Set<string>()

  const processedRanges: Array<{
    oldStartIdx: number
    newStartIdx: number
    oldLineCount: number
    newLineCount: number
  }> = []

  changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
    const oldStartLine = oldDoc.lineAt(fromA)
    const deletedText = oldDoc.sliceString(fromA, toA)
    const deletedNewlines = countNewlines(deletedText)
    const insertedStr = inserted.toString()
    const insertedNewlines = countNewlines(insertedStr)

    let oldStartIdx: number
    let oldLineCount: number

    if (fromA === toA) {
      oldStartIdx = oldStartLine.number - 1
      oldLineCount = 1
    } else if (deletedText === "\n") {
      oldStartIdx = Math.max(0, oldStartLine.number - 2)
      oldLineCount = 2
    } else {
      const fromAtBoundary = fromA === oldStartLine.from
      const toAtBoundary = toA === (toA >= oldDoc.length ? oldDoc.length : oldDoc.lineAt(toA).from)
      if (fromAtBoundary && toAtBoundary && deletedNewlines > 0) {
        oldStartIdx = oldStartLine.number - 1
        oldLineCount = deletedNewlines
      } else {
        oldStartIdx = oldStartLine.number - 1
        oldLineCount = deletedNewlines + 1
      }
    }

    let newStartIdx: number
    let newLineCount: number

    const newStartLine = newDoc.lineAt(fromB)
    newStartIdx = newStartLine.number - 1

    if (fromB === toB && insertedStr.length === 0) {
      newLineCount = Math.max(0, oldLineCount - deletedNewlines)
    } else {
      newLineCount = insertedNewlines + 1
    }

    processedRanges.push({ oldStartIdx, newStartIdx, oldLineCount, newLineCount })
  })

  for (let i = processedRanges.length - 1; i >= 0; i--) {
    const { oldStartIdx, newStartIdx, oldLineCount, newLineCount } = processedRanges[i]

    const removedIds = lineOrder.splice(oldStartIdx, oldLineCount)

    const newIds: string[] = []
    for (let j = 0; j < newLineCount; j++) {
      const id = j < removedIds.length ? removedIds[j] : generateLineId()
      newIds.push(id)
    }

    lineOrder.splice(newStartIdx, 0, ...newIds)

    for (const id of newIds) {
      changedLineSet.add(id)
    }
    for (const id of removedIds) {
      if (!newIds.includes(id)) {
        changedLineSet.add(id)
      }
    }
  }

  while (lineOrder.length < newDoc.lines) {
    const id = generateLineId()
    lineOrder.push(id)
    changedLineSet.add(id)
  }
  while (lineOrder.length > newDoc.lines) {
    const id = lineOrder.pop()!
    delete lineData[id]
  }

  for (let i = 0; i < lineOrder.length; i++) {
    const id = lineOrder[i]
    const lineContent = newDoc.line(i + 1).text
    const h = hashContent(lineContent)

    if (!lineData[id]) {
      lineData[id] = { ts: now, h }
      changedLineSet.add(id)
    } else if (lineData[id].h !== h) {
      lineData[id] = { ...lineData[id], ts: now, h }
      changedLineSet.add(id)
    }
  }

  const validIds = new Set(lineOrder)
  for (const id of Object.keys(lineData)) {
    if (!validIds.has(id)) {
      delete lineData[id]
    }
  }

  return {
    fileData: {
      fileId: oldFileData.fileId,
      updatedAt: now,
      revision: oldFileData.revision + 1,
      lineOrder,
      lineData,
    },
    changedLineIds: Array.from(changedLineSet),
  }
}
