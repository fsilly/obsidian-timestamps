import {
  ViewPlugin,
  ViewUpdate,
  EditorView,
  GutterMarker,
  gutter,
} from "@codemirror/view"
import type { TimestampStore } from "./TimestampStore"
import type { FileData } from "./types"
import { reconcile, initFileData } from "./LineTracker"

function formatTimestamp(ts: number): string {
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

class TimestampGutterMarker extends GutterMarker {
  constructor(private text: string) {
    super()
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span")
    span.className = "cm-timestamp-marker"
    span.textContent = this.text
    return span
  }
}

export function createTimestampExtensions(
  store: TimestampStore,
  getFilePath: () => string,
) {
  let fileData: FileData | null = null

  const plugin = ViewPlugin.fromClass(
    class {
      constructor(view: EditorView) {
        const filePath = getFilePath()
        const existing = store.getFileData(filePath)
        if (existing && existing.lineOrder.length === view.state.doc.lines) {
          fileData = existing
        } else if (view.state.doc.lines > 0) {
          const result = initFileData(view.state)
          store.setFileData(filePath, result.fileData)
          fileData = result.fileData
        } else {
          fileData = null
        }
      }

      update(update: ViewUpdate) {
        const filePath = getFilePath()
        if (!filePath) return

        for (const tr of update.transactions) {
          if (!tr.docChanged) continue
          if (!fileData) {
            if (update.state.doc.lines > 0) {
              const result = initFileData(update.state)
              store.setFileData(filePath, result.fileData)
              fileData = result.fileData
            }
            continue
          }
          const result = reconcile(
            update.startState,
            update.state,
            tr,
            fileData,
            Date.now(),
          )
          fileData = result.fileData
          store.setFileData(filePath, fileData)
        }
      }
    },
  )

  const timestampGutter = gutter({
    class: "cm-timestamp-gutter",
    lineMarker: (view, line) => {
      if (!fileData) return null
      const lineIndex = view.state.doc.lineAt(line.from).number - 1
      const id = fileData.lineOrder[lineIndex]
      if (!id) return null
      const record = fileData.lineData[id]
      if (!record) return null
      return new TimestampGutterMarker(formatTimestamp(record.ts))
    },
    lineMarkerChange: (update) => update.docChanged,
    initialSpacer: () => new TimestampGutterMarker("00:00"),
  })

  return [plugin, timestampGutter]
}
