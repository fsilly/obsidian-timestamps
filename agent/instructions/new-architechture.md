## 1. Features

### Core Features

* Per-line “last edited” timestamps
* Visual gutter/sidebar rendering beside editor lines
* Timestamps stored externally (never injected into Markdown)
* Stable line identity during:

  * insertions
  * deletions
  * splits
  * merges
  * paste operations
* Real-time synchronization while typing
* Scroll virtualization support
* Multi-pane/editor support
* Persistence across Obsidian restarts

### Advanced Features

* Relative time rendering

  * “2m ago”
  * “Yesterday”
  * absolute date on hover
* Color fading based on recency
* Configurable timestamp granularity

  * line
  * paragraph/block
* Ignore insignificant edits

  * whitespace-only
  * formatting-only
* Bulk operation detection
* Undo/redo awareness
* Debounced persistence
* File rename/move handling
* Optional Git-aware initialization

  * bootstrap timestamps from Git blame

### UX Features

* Toggle visibility
* Hover tooltips
* Theme compatibility
* Minimal visual noise
* Per-vault settings
* Performance diagnostics mode

### Optional Future Features

* Heatmap editing visualization
* Author tracking (multi-device)
* Historical edit timeline
* Export/import metadata
* Time decay visualization
* Statistics dashboard

---

# 2. Stack, Packages, Dependencies

## Primary Stack

### Language

* TypeScript

### Runtime

* Obsidian Plugin API
* Electron environment
* CodeMirror 6 editor internals

### Build Tooling

* `esbuild` (preferred for Obsidian plugins)
  OR
* `tsup`

---

## Required Core Dependencies

### Obsidian Types

* [obsidian-api official docs](https://docs.obsidian.md/Plugins/Getting+started/Build+a+plugin?utm_source=chatgpt.com)
* `obsidian`

### Editor Layer

* [CodeMirror 6 docs](https://codemirror.net/docs/?utm_source=chatgpt.com)

Important CM6 packages:

```txt
@codemirror/state
@codemirror/view
@codemirror/rangeset
@codemirror/language
```

These are essential for:

* line decorations
* viewport tracking
* editor transactions
* stable mappings during edits

---

## Suggested Utility Packages

### Persistence

```txt
idb-keyval
```

Why:

* lightweight IndexedDB wrapper
* async persistence
* avoids filesystem churn

Alternative:

```txt
localforage
```

---

### Diffing / Change Tracking

```txt
fast-diff
```

OR

```txt
diff-match-patch
```

Useful for:

* line identity preservation
* merge/split detection
* paste analysis

---

### Time Formatting

```txt
dayjs
```

Plugins:

```txt
relativeTime
localizedFormat
```

---

### Stable IDs

```txt
nanoid
```

Used for:

* line identity tokens
* metadata keys

---

### Data Structures

Potentially:

```txt
immutable
```

Usually unnecessary unless scaling heavily.

---

## Dev Dependencies

```txt
typescript
esbuild
@types/node
obsidian
```

Recommended:

```txt
eslint
prettier
```

---

# 3. Architecture

## High-Level Architecture

```txt
┌─────────────────────────┐
│ Obsidian Markdown View  │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ CodeMirror Extension    │
│ - transaction listener  │
│ - viewport observer     │
│ - decoration renderer   │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ Line Identity Engine    │
│ - stable IDs            │
│ - diff reconciliation   │
│ - split/merge tracking  │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ Timestamp Store         │
│ - in-memory cache       │
│ - persistence adapter   │
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│ IndexedDB / JSON Store  │
└─────────────────────────┘
```

---

## Recommended Internal Modules

### `EditorExtension.ts`

Responsibilities:

* CM6 extension registration
* transaction hooks
* viewport listeners
* decoration updates

---

### `LineTracker.ts`

Core intelligence layer.

Responsibilities:

* maintain stable line IDs
* reconcile edits
* map old/new line positions
* handle:

  * paste
  * delete
  * split
  * merge

This is the hardest part.

---

### `TimestampStore.ts`

Responsibilities:

* metadata lifecycle
* caching
* persistence batching
* garbage collection

Data model:

```ts
type LineRecord = {
  id: string
  updatedAt: number
}
```

---

### `DecorationRenderer.ts`

Responsibilities:

* render timestamps
* viewport optimization
* styling hooks

Use:

* CM6 decorations
* widgets
* gutter markers

---

### `PersistenceAdapter.ts`

Abstract persistence layer:

```ts
interface PersistenceAdapter {
  load(file: string): Promise<FileMetadata>
  save(file: string, data: FileMetadata): Promise<void>
}
```

Enables future:

* IndexedDB
* filesystem
* remote sync

---

### `SettingsManager.ts`

Plugin settings:

* visibility
* formatting
* retention
* debounce interval
* ignored edits

---

# Recommended Data Model

## File Metadata

```ts
type FileMetadata = {
  version: 1
  fileHash: string
  lines: Record<string, LineMetadata>
}
```

---

## Line Metadata

```ts
type LineMetadata = {
  updatedAt: number
  contentHash?: string
}
```

---

## Critical Design Choice:

DO NOT key timestamps by line number.

Line numbers are unstable.

Use:

* stable generated IDs
* mapping/reconciliation engine

---

# 4. Relevant Documentation

## Obsidian Plugin Development

* [Obsidian Plugin Developer Docs](https://docs.obsidian.md/Plugins/Getting+started/Build+a+plugin?utm_source=chatgpt.com)
* [Obsidian Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin?utm_source=chatgpt.com)

---

## CodeMirror 6

Most important resource.

* [CodeMirror 6 Guide](https://codemirror.net/docs/guide/?utm_source=chatgpt.com)
* [CodeMirror 6 Reference](https://codemirror.net/docs/ref/?utm_source=chatgpt.com)

Critical APIs:

* `ViewPlugin`
* `Decoration`
* `RangeSet`
* `StateField`
* `Transaction`
* `ChangeSet`

---

## IndexedDB

* [MDN IndexedDB Docs](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API?utm_source=chatgpt.com)

---

## Diff Algorithms

* [diff-match-patch repository](https://github.com/google/diff-match-patch?utm_source=chatgpt.com)

---

## Obsidian Community Examples

Useful references:

* gutter plugins
* inline decorators
* metadata plugins
* CM6 integrations

Search GitHub:

```txt
obsidian codemirror decoration plugin
```

---

# 5. What We Want to Avoid

## ❌ Avoid Modifying Markdown Files

Never insert:

```md
<!-- edited: ... -->
```

Reasons:

* pollutes notes
* creates Git noise
* breaks portability
* conflicts with formatting tools

---

## ❌ Avoid Line-Number-Based Storage

Bad:

```json
{
  "12": "timestamp"
}
```

Why:

* collapses after edits
* impossible to maintain integrity

---

## ❌ Avoid Full-Document Reprocessing On Every Keystroke

Bad:

```txt
recompute all lines every transaction
```

Why:

* destroys typing performance
* scales terribly on large notes

Use:

* incremental transaction analysis

---

## ❌ Avoid DOM Mutation Outside CodeMirror APIs

Bad:

```js
document.querySelector(...)
```

Why:

* fragile
* breaks with editor updates

Use:

* CM6 decorations/widgets only

---

## ❌ Avoid Synchronous Disk Writes During Typing

Bad:

```txt
save metadata on every keystroke
```

Why:

* input lag
* Electron filesystem contention

Use:

* debounced async persistence

---

## ❌ Avoid Using Raw Editor Line Handles As IDs

Editor line handles are not stable across:

* reloads
* reparsing
* undo history

---

## ❌ Avoid Rendering Timestamps For Offscreen Lines

Must virtualize.

Only render visible viewport lines.

---

## ❌ Avoid Heavy Diff Algorithms On Large Documents

Full Myers diff on every edit becomes expensive.

Prefer:

* transaction-aware incremental mapping
* CM6 `ChangeSet`

---

# Recommended Technical Direction

The best implementation strategy is:

## Use CodeMirror Transactions As Source of Truth

Instead of:

```txt
"what changed in the document?"
```

Think:

```txt
"what exact edit transaction occurred?"
```

CM6 already provides:

* insertion ranges
* deletion ranges
* mappings
* positional transforms

This is vastly more efficient and reliable.

---

# Best Persistence Strategy

Recommended:

## Hybrid Model

### In-memory

Fast active cache while editing

### IndexedDB

Persistent long-term storage

### Optional export

JSON snapshot per vault

This balances:

* speed
* reliability
* portability

---

# Biggest Engineering Challenge

The hardest problem is NOT rendering.

It is:

## Stable Line Identity Through Arbitrary Edits

Examples:

* user presses Enter mid-line
* pastes 100 lines
* deletes a paragraph
* undo/redo chains
* multi-cursor edits

You need reconciliation heuristics:

* content similarity
* positional proximity
* transaction semantics

This is the real core of the plugin.

---

# Suggested MVP Scope

Start with:

## Phase 1

* visible line timestamps
* viewport rendering
* simple persistence
* basic insert/delete tracking

## Phase 2

* stable reconciliation engine
* undo awareness
* optimization

## Phase 3

* advanced heuristics
* Git bootstrap
* analytics
* author tracking
