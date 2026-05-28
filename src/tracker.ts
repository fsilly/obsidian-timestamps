import { diff } from 'fast-myers-diff'
import { LineNode, FileState } from './types'
import { generateId, hashText } from './utils'

function getLineOrder(state: FileState): string[] {
  const order: string[] = []
  let cur = state.head
  while (cur) {
    order.push(cur)
    cur = state.lines[cur]?.next ?? null
  }
  return order
}

export function getTextLines(state: FileState): string[] {
  return getLineOrder(state).map(id => state.lines[id].text)
}

export function buildInitialState(text: string[], ts: number): FileState {
  const lines: Record<string, LineNode> = {}
  const order: string[] = []

  for (let i = 0; i < text.length; i++) {
    const id = generateId()
    order.push(id)
    lines[id] = {
      text: text[i],
      ts,
      hash: hashText(text[i]),
      prev: i > 0 ? order[i - 1] : null,
      next: null,
    }
  }

  for (let i = 0; i < order.length - 1; i++) {
    lines[order[i]].next = order[i + 1]
  }

  return {
    fileId: generateId('f'),
    updatedAt: ts,
    revision: 0,
    head: order.length > 0 ? order[0] : null,
    lines,
  }
}

export function reconcileState(
  state: FileState,
  newText: string[],
): FileState {
  const oldOrder = getLineOrder(state)
  const oldText = oldOrder.map(id => state.lines[id].text)

  const changes = Array.from(diff(oldText, newText))
  if (changes.length === 0) return state

  const lines: Record<string, LineNode> = {}
  const newOrder: string[] = []
  let oldIdx = 0

  for (const [startOld, endOld, startNew, endNew] of changes) {
    while (oldIdx < startOld) {
      const id = oldOrder[oldIdx]
      lines[id] = { ...state.lines[id] }
      newOrder.push(id)
      oldIdx++
    }

    const oldCount = endOld - startOld
    const newCount = endNew - startNew

    if (oldCount > 0 && oldCount === newCount) {
      for (let i = 0; i < oldCount; i++) {
        const id = oldOrder[startOld + i]
        lines[id] = {
          text: newText[startNew + i],
          ts: Date.now(),
          hash: hashText(newText[startNew + i]),
          prev: null,
          next: null,
        }
        newOrder.push(id)
      }
      oldIdx += oldCount
    } else {
      oldIdx += oldCount
      for (let i = startNew; i < endNew; i++) {
        const id = generateId()
        lines[id] = {
          text: newText[i],
          ts: Date.now(),
          hash: hashText(newText[i]),
          prev: null,
          next: null,
        }
        newOrder.push(id)
      }
    }
  }

  while (oldIdx < oldOrder.length) {
    const id = oldOrder[oldIdx]
    lines[id] = { ...state.lines[id] }
    newOrder.push(id)
    oldIdx++
  }

  for (let i = 0; i < newOrder.length; i++) {
    lines[newOrder[i]].prev = i > 0 ? newOrder[i - 1] : null
    lines[newOrder[i]].next = i < newOrder.length - 1 ? newOrder[i + 1] : null
  }

  return {
    fileId: state.fileId,
    updatedAt: Date.now(),
    revision: state.revision + 1,
    head: newOrder.length > 0 ? newOrder[0] : null,
    lines,
  }
}
