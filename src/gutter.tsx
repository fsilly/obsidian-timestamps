import { GutterMarker, gutter, EditorView } from '@codemirror/view'
import { RangeSetBuilder } from '@codemirror/state'
import { createRoot } from 'react-dom/client'
import React from 'react'

let gutterDebug = false
let gutterLocale = ''

export function setGutterDebug(v: boolean) {
  gutterDebug = v
}

export function setGutterLocale(locale: string) {
  gutterLocale = locale
}

function fmt(ts: number): string {
  const locale = gutterLocale || navigator.language
  const d = new Date(ts)
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

interface Props {
  ts: number
}

function TimestampLabel({ ts }: Props) {
  return React.createElement('span', { className: 'ts-gutter-label' }, fmt(ts))
}

class TsMarker extends GutterMarker {
  constructor(readonly ts: number, readonly line: number) {
    super()
  }

  eq(other: TsMarker) {
    return other.ts === this.ts
  }

  toDOM() {
    if (gutterDebug) {
      console.log('[timestamps] gutter: TsMarker.toDOM — line', this.line, 'ts', this.ts)
    }
    const el = document.createElement('div')
    el.className = 'ts-gutter-cell ts-gutter-timestamp'
    const root = createRoot(el)
    root.render(React.createElement(TimestampLabel, { ts: this.ts }))
    ;(el as any).__reactRoot = root
    return el
  }

  destroy(dom: HTMLElement) {
    if (gutterDebug) {
      console.log('[timestamps] gutter: TsMarker.destroy — line', this.line)
    }
    ;(dom as any).__reactRoot?.unmount()
  }
}

function buildMarkers(
  view: EditorView,
  getTimestamp: (lineText: string) => number | null,
) {
  const builder = new RangeSetBuilder<GutterMarker>()
  const doc = view.state.doc
  let count = 0
  for (let i = 1; i <= doc.lines; i++) {
    const line = doc.line(i)
    const ts = getTimestamp(line.text)
    if (ts !== null) {
      builder.add(line.from, line.from, new TsMarker(ts, i))
      count++
    }
  }
  if (gutterDebug) {
    console.log('[timestamps] gutter: built', count, 'markers for', doc.lines, 'lines')
  }
  return builder.finish()
}

export function timestampGutter(
  getTimestamp: (lineText: string) => number | null,
) {
  return gutter({
    class: 'cm-ts-gutter-timestamp',
    markers(view) {
      return buildMarkers(view, getTimestamp)
    },
  })
}
