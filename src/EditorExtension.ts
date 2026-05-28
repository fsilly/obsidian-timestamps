import { ViewPlugin, Decoration, DecorationSet, EditorView, ViewUpdate, PluginValue } from '@codemirror/view'
import { LineTracker } from './LineTracker'
import { TimestampStore } from './TimestampStore'
import { DecorationRenderer } from './DecorationRenderer'
import type { TimestampSettings } from './types'

export function createTimestampExtension(
  store: TimestampStore,
  getFilePath: (view: EditorView) => string | null,
  settings: TimestampSettings,
) {
  class TimestampPlugin implements PluginValue {
    lineTracker: LineTracker
    decorationRenderer: DecorationRenderer
    currentFilePath: string | null = null
    private loaded = false

    constructor(view: EditorView) {
      this.lineTracker = new LineTracker(view.state.doc.lines)
      this.decorationRenderer = new DecorationRenderer(settings.relativeTime)
      this.currentFilePath = getFilePath(view)

      if (this.currentFilePath) {
        store.loadFile(this.currentFilePath).then(() => {
          this.loaded = true
          view.requestMeasure()
        })
      }
    }

    update(update: ViewUpdate) {
      if (!settings.enabled) {
        return
      }

      if (!this.currentFilePath) {
        this.currentFilePath = getFilePath(update.view)
        if (this.currentFilePath) {
          store.loadFile(this.currentFilePath).then(() => {
            this.loaded = true
            update.view.requestMeasure()
          })
        }
      }

      if (!this.currentFilePath) return

      if (!this.loaded) {
        store.loadFile(this.currentFilePath).then(() => {
          this.loaded = true
          update.view.requestMeasure()
        })
        return
      }

      if (update.docChanged) {
        for (const tr of update.transactions) {
          if (!tr.changes.empty && tr.startState.doc.lines > 0) {
            const touchedIds = this.lineTracker.applyTransaction(tr)
            const now = Date.now()
            for (const id of touchedIds) {
              store.touchLine(this.currentFilePath, id, now)
            }
          }
        }
      }

      if (update.viewportChanged || update.docChanged) {
        this.decorationRenderer.getDecorationSet(
          update.view,
          this.lineTracker.lineIds,
          (lineId: string) => store.getLineMetadataSync(this.currentFilePath!, lineId),
        )
      }
    }

    destroy() {
      store.flush()
    }
  }

  return ViewPlugin.fromClass(TimestampPlugin, {
    decorations: (v: TimestampPlugin) => {
      if (!settings.enabled) return Decoration.none
      return v.decorationRenderer.getLastDecorationSet()
    },
  })
}
