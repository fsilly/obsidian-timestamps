import { Decoration, WidgetType, EditorView } from '@codemirror/view'
import { RangeSetBuilder } from '@codemirror/state'
import type { LineMetadata } from './types'
import type { DecorationSet } from './types'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'

dayjs.extend(relativeTime)

class TimestampWidget extends WidgetType {
  constructor(
    private timestamp: number,
    private relative: boolean,
  ) {
    super()
  }

  toDOM(_view: EditorView): HTMLElement {
    const span = document.createElement('span')
    span.className = 'ts-line-timestamp'
    const date = dayjs(this.timestamp)
    span.textContent = this.relative ? date.fromNow() : date.format('YYYY-MM-DD HH:mm')
    span.title = date.format('YYYY-MM-DD HH:mm:ss')
    return span
  }

  eq(other: TimestampWidget): boolean {
    return other.timestamp === this.timestamp && other.relative === this.relative
  }

  ignoreEvent(): boolean {
    return true
  }
}

export class DecorationRenderer {
  private lastDecorationSet: DecorationSet = Decoration.none
  private relative: boolean

  constructor(relative = true) {
    this.relative = relative
  }

  setRelative(relative: boolean): void {
    this.relative = relative
  }

  buildDecorations(
    view: EditorView,
    lineIds: string[],
    getMetadata: (lineId: string) => LineMetadata | undefined,
  ): DecorationSet {
    const builder = new RangeSetBuilder<Decoration>()
    const { from, to } = view.viewport

    for (let pos = from; pos <= to;) {
      const line = view.state.doc.lineAt(pos)
      const lineIndex = line.number - 1
      const lineId = lineIds[lineIndex]

      if (lineId) {
        const meta = getMetadata(lineId)
        if (meta) {
          const age = Date.now() - meta.updatedAt
          const freshness = Math.min(age / 86_400_000, 1)

          const lineDeco = Decoration.line({
            class: `ts-line ts-age-${Math.floor(freshness * 10)}`,
          })
          builder.add(line.from, line.from, lineDeco)

          const widgetDeco = Decoration.widget({
            widget: new TimestampWidget(meta.updatedAt, this.relative),
            side: 1,
          })
          builder.add(line.to, line.to, widgetDeco)
        }
      }

      pos = line.to + 1
    }

    this.lastDecorationSet = builder.finish()
    return this.lastDecorationSet
  }

  getLastDecorationSet(): DecorationSet {
    return this.lastDecorationSet
  }

  getDecorationSet(
    view: EditorView,
    lineIds: string[],
    getMetadata: (lineId: string) => LineMetadata | undefined,
  ): DecorationSet {
    return this.buildDecorations(view, lineIds, getMetadata)
  }
}
