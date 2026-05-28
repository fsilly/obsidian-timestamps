# Prompt — Refactor and Stabilize Obsidian Line Timestamp Plugin

You are refactoring an Obsidian plugin that displays per-line edit timestamps inside the editor.

You already have access to a complete bug inventory and architectural analysis document.

Your task is NOT to patch isolated bugs individually.

Your task is to redesign the plugin architecture so it robustly achieves the actual product goal.

---

# 1. Goal

Build a stable, efficient, production-grade Obsidian plugin that:

* tracks when lines were last meaningfully edited
* persists timestamps outside Markdown files
* visually renders timestamps beside lines
* never mutates note content
* remains synchronized during:

  * typing
  * scrolling
  * pane splitting
  * resizing
  * folding
  * virtualization
* scales to large vaults and large files
* minimizes disk IO and DOM churn
* integrates correctly with CodeMirror 6

The plugin should feel native to Obsidian.

---

# 2. Required Features

## Timestamp Tracking

* Track last edit timestamp per logical line
* Update timestamps only on meaningful content changes
* Support insertion/deletion/reordering without catastrophic timestamp drift
* Preserve timestamp identity as much as reasonably possible

---

## Rendering

* Render timestamps visually only
* Never inject text into Markdown content
* Rendering must remain aligned while:

  * scrolling
  * resizing
  * pane splitting
  * folding
  * wrapping
  * virtualization

---

## Persistence

* Persist timestamps externally
* Avoid rewriting entire metadata on every keystroke
* Use in-memory state with debounced persistence
* Handle missing/corrupted metadata safely

---

## Multi-View Support

Support:

* multiple editor panes
* pane duplication
* multiple windows/popouts
* switching active notes

without overlay conflicts.

---

## Performance

Must avoid:

* full rerenders on every edit
* full metadata rewrites on every edit
* raw DOM overlay rebuilding
* expensive synchronous operations

Plugin must remain responsive in:

* large notes
* fast typing
* large vaults

---

# 3. Proposed Architecture

You are strongly encouraged to redesign around CodeMirror 6 extension APIs rather than raw DOM manipulation.

Preferred architecture:

---

## Editor Integration Layer

Use CodeMirror 6:

* decorations
* widgets
* gutters
* viewport APIs
* transaction listeners

DO NOT manually overlay absolutely-positioned DOM nodes over `.cm-line` elements.

Avoid:

```ts
getBoundingClientRect()
document.createElement()
appendChild()
querySelector(".cm-line")
```

unless absolutely necessary.

---

## State Layer

Maintain centralized in-memory metadata state:

```ts
Map<filePath, TimestampState>
```

Avoid repeated:

```ts
JSON.parse
JSON.stringify
adapter.read
adapter.write
```

during typing.

---

## Persistence Layer

Implement:

* debounced writes
* atomic persistence
* lazy loading per file if possible

Prefer:

```text
memory state
↓
debounced flush
↓
disk persistence
```

instead of:

```text
edit
↓
read file
↓
write file
```

---

## Timestamp Identity Strategy

Line-number-only identity is insufficient.

Implement a more stable strategy such as:

* lightweight line hashing
* diff-based remapping
* Myers diff
* paragraph-level identity
* content anchors

Goal:

* minimize timestamp drift after insertions/deletions

Perfect history preservation is NOT required.

Reasonable stability is sufficient.

---

## Rendering Strategy

Preferred:

* CodeMirror gutter extension
  OR
* CodeMirror decorations/widgets

Rendering must:

* follow viewport updates automatically
* work with virtualization
* work with folding
* avoid manual coordinate calculations

---

## Event Handling

Avoid relying solely on:

```ts
workspace.on("editor-change")
```

Prefer:

* CodeMirror transactions
* document diffs
* change sets

Update timestamps only when actual content changes occur.

---

# 4. Unwanted Code Generations

DO NOT generate code that:

---

## Uses Raw DOM Overlay Positioning

Avoid:

```ts
getBoundingClientRect()
style.top = ...
style.left = ...
position: absolute
```

This architecture is fragile and should be removed.

---

## Rebuilds Entire UI Per Keystroke

Avoid:

```ts
remove()
recreate all overlays
```

Use incremental rendering.

---

## Performs Full Disk Writes During Typing

Avoid:

```ts
loadMetadata()
saveMetadata()
```

inside every edit handler.

---

## Assumes Single Editor Instance

Avoid:

```ts
getActiveViewOfType(MarkdownView)
```

as the core rendering model.

Support multiple editor instances correctly.

---

## Depends on `.cm-line` DOM Queries

Avoid:

```ts
getElementsByClassName("cm-line")
```

CodeMirror virtualizes rendering.

Use editor APIs instead.

---

## Uses Hardcoded Pixel Offsets

Avoid:

```ts
top - 36
left - 500
width = "60px"
```

Rendering must adapt naturally to:

* themes
* zoom
* fonts
* layout changes

---

## Uses Line Numbers as Sole Identity

Avoid:

```ts
timestamps[lineNumber]
```

without remapping strategy.

---

## Uses Global DOM Queries

Avoid:

```ts
document.querySelector(...)
```

for editor-local UI.

---

## Uses Synchronous Full-State Parsing Repeatedly

Avoid repeated:

```ts
JSON.parse
JSON.stringify
```

of the full metadata blob.

---

# 5. Expected Deliverables

Produce:

1. Refactored plugin architecture
2. Updated data model
3. Stable rendering strategy
4. Improved persistence layer
5. Incremental timestamp update logic
6. Cleanup/lifecycle handling
7. Multi-pane-safe rendering
8. Reasonable timestamp remapping strategy

---

# 6. Success Criteria

The plugin is considered successful if:

* timestamps visually track lines reliably
* scrolling never desynchronizes rendering
* large files remain performant
* typing remains smooth
* no full overlay rebuilds occur
* timestamps survive moderate edits reasonably well
* plugin works correctly with:

  * split panes
  * folding
  * wrapping
  * virtualization
  * multiple notes
* no raw DOM coordinate hacks are required

The final implementation should resemble a native CodeMirror extension integrated into Obsidian rather than a floating DOM overlay hack.
