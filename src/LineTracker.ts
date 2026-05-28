import { nanoid } from 'nanoid'
import type { Transaction } from '@codemirror/state'

export class LineTracker {
  lineIds: string[] = []

  constructor(lineCount: number) {
    this.lineIds = Array.from({ length: lineCount }, () => nanoid())
  }

  getLineId(lineIndex: number): string | undefined {
    return this.lineIds[lineIndex]
  }

  reset(lineCount: number): void {
    this.lineIds = Array.from({ length: lineCount }, () => nanoid())
  }

  applyTransaction(tr: Transaction): Set<string> {
    const oldDoc = tr.startState.doc
    const oldLineIds = this.lineIds
    const newLineIds: string[] = []
    const touchedIds = new Set<string>()

    let oldLineIdx = 0

    tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
      const safeFromA = Math.min(Math.max(fromA, 0), oldDoc.length)
      const safeToA = Math.min(Math.max(toA, safeFromA), oldDoc.length)
      const oldStartLine = oldDoc.lineAt(safeFromA).number - 1
      const oldEndLine = safeToA <= safeFromA
        ? oldStartLine - 1
        : oldDoc.lineAt(Math.min(safeToA - 1, Math.max(oldDoc.length - 1, 0))).number - 1

      const insertedText = inserted.sliceString(0)
      const insertedLines = insertedText.split('\n')
      const newLineCount = insertedLines.length

      for (; oldLineIdx <= oldStartLine - 1; oldLineIdx++) {
        newLineIds.push(oldLineIds[oldLineIdx])
      }

      if (fromA === toA) {
        if (newLineCount === 1) {
          newLineIds.push(oldLineIds[oldStartLine])
          touchedIds.add(oldLineIds[oldStartLine])
          oldLineIdx = oldStartLine + 1
        } else {
          newLineIds.push(oldLineIds[oldStartLine])
          touchedIds.add(oldLineIds[oldStartLine])
          for (let i = 1; i < newLineCount; i++) {
            newLineIds.push(nanoid())
          }
          oldLineIdx = oldStartLine + 1
        }
      } else {
        const oldLinesRemoved = oldEndLine - oldStartLine + 1

        if (newLineCount === 0) {
          oldLineIdx += oldLinesRemoved
        } else if (newLineCount >= oldLinesRemoved) {
          for (let i = 0; i < oldLinesRemoved; i++) {
            newLineIds.push(oldLineIds[oldStartLine + i])
            touchedIds.add(oldLineIds[oldStartLine + i])
          }
          for (let i = 0; i < newLineCount - oldLinesRemoved; i++) {
            newLineIds.push(nanoid())
          }
          oldLineIdx += oldLinesRemoved
        } else {
          for (let i = 0; i < newLineCount; i++) {
            newLineIds.push(oldLineIds[oldStartLine + i])
            touchedIds.add(oldLineIds[oldStartLine + i])
          }
          oldLineIdx += oldLinesRemoved
        }
      }
    })

    for (; oldLineIdx < oldLineIds.length; oldLineIdx++) {
      newLineIds.push(oldLineIds[oldLineIdx])
    }

    const newDoc = tr.state.doc
    if (newLineIds.length !== newDoc.lines) {
      this.lineIds = Array.from({ length: newDoc.lines }, () => nanoid())
      return new Set(this.lineIds)
    }

    this.lineIds = newLineIds
    return touchedIds
  }
}
