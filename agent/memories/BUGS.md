# Obsidian Line Timestamp Plugin — Agent Memory / Bug Inventory

## Plugin Goal

The plugin aims to provide **non-invasive per-line edit timestamps** inside the Obsidian editor.

Core intended behavior:

* Track when each line of a Markdown document was last edited
* Persist timestamps outside the Markdown file itself
* Render timestamps visually beside editor lines
* Never modify actual document content
* Keep timestamps visually synchronized with lines during editing
* Maintain stable timestamp identity through edits
* Operate efficiently during continuous typing and scrolling

---

# Current Architecture Summary

Current implementation:

* Obsidian plugin written in TypeScript
* Uses Obsidian Plugin API
* Hooks into `editor-change` and `file-open`
* Stores timestamps in JSON metadata
* Renders floating HTML overlays beside CodeMirror lines
* Uses direct DOM positioning (`getBoundingClientRect`)
* Uses line numbers as timestamp identifiers

---

# Bug Inventory

---

## 1. Metadata Key Mismatch

### Type

Data lookup inconsistency

### Unwanted Behavior

Timestamps are saved using file paths but rendered using file names.

This causes:

* missing timestamps
* collisions between same-named files
* incorrect rendering

### Code

Saving:

```ts
metadata[filePath][lineNumber.toString()] = timestamp;
```

Rendering:

```ts
const fileName = this.app.workspace.getActiveFile()?.name;
const timestamp = timestamps[fileName][i];
```

### Related Code

```ts
file.path
file.name
```

### Potential Fix Direction

Use canonical file path everywhere.

---

## 2. Plugin Crashes on First Launch

### Type

Missing file handling

### Unwanted Behavior

Plugin assumes metadata file already exists.

Fresh installs crash during:

```ts
adapter.read(...)
```

### Code

```ts
const metadataFile = await this.app.vault.adapter.read(
    this.METADATA_FILE
);
```

### Related Code

```ts
loadMetadata()
```

### Potential Fix Direction

Catch missing-file errors and return empty metadata object.

---

## 3. Undefined Metadata Access

### Type

Unsafe object access

### Unwanted Behavior

Rendering crashes if file metadata does not exist.

### Code

```ts
const timestamp = timestamps[fileName][i];
```

### Related Code

```ts
timestamps[fileName]
```

### Potential Fix Direction

Use optional chaining and existence checks.

---

## 4. Full Disk Write on Every Keystroke

### Type

Performance / IO abuse

### Unwanted Behavior

Every character typed triggers:

* metadata read
* JSON parse
* metadata write
* JSON stringify

Causes:

* lag
* SSD wear
* poor scalability

### Code

```ts
await this.updateLineTimestamp(...)
```

### Related Code

```ts
loadMetadata()
saveMetadata()
handleEditorChange()
```

### Potential Fix Direction

Introduce in-memory cache + debounced persistence.

---

## 5. Async Write Race Conditions

### Type

Concurrency issue

### Unwanted Behavior

Rapid edits can overwrite newer timestamp state with older writes.

### Code

```ts
const metadata = await this.loadMetadata();
metadata[filePath][line] = timestamp;
await this.saveMetadata(metadata);
```

### Related Code

```ts
handleEditorChange()
```

### Potential Fix Direction

Use single in-memory state + queued writes.

---

## 6. Line Number Identity Instability

### Type

Fundamental data model flaw

### Unwanted Behavior

Inserting/deleting lines shifts all subsequent timestamps.

Timestamps become attached to wrong lines.

### Code

```ts
metadata[filePath][lineNumber]
```

### Related Code

```ts
editor.getCursor("from")
```

### Potential Fix Direction

Track stable line identity using diffing or hashing.

---

## 7. Deleted Lines Never Removed

### Type

Metadata leak

### Unwanted Behavior

Deleted lines leave orphaned timestamps forever.

Metadata grows indefinitely.

### Code

No deletion handling exists.

### Related Code

```ts
updateLineTimestamp()
```

### Potential Fix Direction

Detect deleted lines during diff phase.

---

## 8. Full Overlay Rebuild Per Edit

### Type

Rendering inefficiency

### Unwanted Behavior

Every edit destroys and recreates all timestamp DOM elements.

Large notes become expensive.

### Code

```ts
existingOverlay.remove();
```

### Related Code

```ts
overlayTimestamps()
```

### Potential Fix Direction

Incrementally update only changed overlays.

---

## 9. Global Overlay Removal

### Type

DOM scope bug

### Unwanted Behavior

Removing overlays globally affects other panes/windows.

### Code

```ts
document.querySelector(".timestamp-overlay-container")
```

### Related Code

```ts
existingOverlay.remove()
```

### Potential Fix Direction

Scope overlay queries to current editor view.

---

## 10. Scroll Desynchronization

### Type

Viewport synchronization bug

### Unwanted Behavior

Timestamps do not reposition while scrolling.

Visual alignment breaks.

### Code

Overlay positions computed only during:

```ts
file-open
editor-change
```

### Related Code

```ts
getBoundingClientRect()
```

### Potential Fix Direction

Attach scroll listeners or use CodeMirror decorations.

---

## 11. Incorrect Coordinate Space Usage

### Type

Layout bug

### Unwanted Behavior

Viewport coordinates are used inside container-relative positioning.

Causes drifting/misalignment.

### Code

```ts
line.getBoundingClientRect()
```

### Related Code

```ts
overlayContainer.style.position = "absolute"
```

### Potential Fix Direction

Convert viewport coords to container-relative coords.

---

## 12. Hardcoded Pixel Offsets

### Type

Layout fragility

### Unwanted Behavior

Theme/font/layout changes break positioning.

### Code

```ts
top - 36
left - 500
```

### Related Code

```ts
timestampElement.style.top
timestampElement.style.left
```

### Potential Fix Direction

Use editor-relative measurements or gutters.

---

## 13. Multi-Pane Editor Breakage

### Type

View management bug

### Unwanted Behavior

Plugin assumes only one active editor exists.

Incorrect overlays appear in split panes.

### Code

```ts
getActiveViewOfType(MarkdownView)
```

### Related Code

```ts
overlayTimestamps()
```

### Potential Fix Direction

Track overlays per editor instance.

---

## 14. Offscreen Lines Have No Timestamps

### Type

Virtualization mismatch

### Unwanted Behavior

Only visible DOM lines receive overlays.

Scrolling causes timestamps to disappear/reappear.

### Code

```ts
getElementsByClassName("cm-line")
```

### Related Code

```ts
CodeMirror virtualization
```

### Potential Fix Direction

Use CodeMirror viewport/decorations API.

---

## 15. Visual Line Index != Document Line Index

### Type

Editor model mismatch

### Unwanted Behavior

Rendered DOM line order may differ from logical document lines.

Breaks with:

* folding
* wrapping
* widgets

### Code

```ts
for (let i = 0; i < lines.length; i++)
```

### Related Code

```ts
view.editor.getLine(i)
```

### Potential Fix Direction

Use CodeMirror state APIs instead of DOM index assumptions.

---

## 16. Overlay Rendering Uses Raw DOM Instead of Editor APIs

### Type

Architectural mismatch

### Unwanted Behavior

Plugin manually reimplements editor synchronization behavior.

Creates:

* scroll bugs
* repaint bugs
* virtualization bugs

### Code

```ts
document.createElement(...)
appendChild(...)
```

### Related Code

```ts
overlayTimestamps()
```

### Potential Fix Direction

Use CodeMirror decorations/widgets/gutters.

---

## 17. Empty Lines Cannot Display Timestamps

### Type

Logic bug

### Unwanted Behavior

Edited empty lines are ignored.

### Code

```ts
if (timestamp && lineText)
```

### Related Code

```ts
lineText === ""
```

### Potential Fix Direction

Check for undefined/null instead of truthiness.

---

## 18. Timestamp Updates Trigger Too Often

### Type

Event semantics issue

### Unwanted Behavior

Timestamps may update during:

* undo
* autocomplete
* plugin edits
* formatting

Not strictly user text edits.

### Code

```ts
workspace.on("editor-change")
```

### Related Code

```ts
handleEditorChange()
```

### Potential Fix Direction

Compare document diffs before updating timestamps.

---

## 19. No Content Diff Verification

### Type

Semantic tracking flaw

### Unwanted Behavior

Typing then reverting still updates timestamp.

Plugin tracks editor activity rather than content changes.

### Code

No diff comparison exists.

### Related Code

```ts
fast-myers-diff import
```

### Potential Fix Direction

Compare previous and next line content.

---

## 20. Imported Diff Library Unused

### Type

Dead dependency / unfinished architecture

### Unwanted Behavior

Signals incomplete implementation.

### Code

```ts
import { diff } from "fast-myers-diff";
```

### Related Code

Unused everywhere.

### Potential Fix Direction

Implement actual line mapping diff system.

---

## 21. No Memory Cache

### Type

State management inefficiency

### Unwanted Behavior

Entire metadata JSON repeatedly reparsed.

### Code

```ts
JSON.parse(metadataFile)
JSON.stringify(metadata)
```

### Related Code

```ts
loadMetadata()
saveMetadata()
```

### Potential Fix Direction

Maintain persistent in-memory metadata state.

---

## 22. Timestamp Formatting Hardcoded to US Locale

### Type

Localization issue

### Unwanted Behavior

Ignores user locale and time format preferences.

### Code

```ts
toLocaleTimeString("en-US")
```

### Related Code

```ts
overlayTimestamps()
```

### Potential Fix Direction

Use system locale or Obsidian locale settings.

---

## 23. Unused Plugin Setting

### Type

Dead configuration

### Unwanted Behavior

`timestampLogLocation` never affects storage path.

### Code

```ts
timestampLogLocation
```

### Related Code

```ts
DEFAULT_SETTINGS
```

### Potential Fix Direction

Wire setting into metadata path resolution.

---

## 24. No Cleanup on Plugin Unload

### Type

Lifecycle cleanup issue

### Unwanted Behavior

Overlay DOM may persist after plugin unload.

### Code

```ts
onunload() {}
```

### Related Code

```ts
timestamp-overlay-container
```

### Potential Fix Direction

Remove overlays and release resources during unload.

---

## 25. Overlay Clipping Risk

### Type

CSS/layout issue

### Unwanted Behavior

Negative left offsets may push timestamps outside visible container.

### Code

```ts
left - 500
```

### Related Code

```ts
overflow: hidden
```

### Potential Fix Direction

Use editor gutter or internal alignment system.

---

## 26. Overlay Width Hardcoded

### Type

Responsive UI issue

### Unwanted Behavior

Longer timestamps/locales/fonts overflow.

### Code

```ts
width = "60px"
```

### Related Code

```ts
timestampElement.style.width
```

### Potential Fix Direction

Allow auto-sizing or CSS-based layout.

---

## 27. Overlay Timing vs Layout Timing

### Type

Rendering lifecycle issue

### Unwanted Behavior

Coordinates may be measured before editor layout stabilizes.

Causes jitter/misalignment.

### Code

```ts
getBoundingClientRect()
```

### Related Code

```ts
overlayTimestamps()
```

### Potential Fix Direction

Schedule rendering after layout frame or use editor lifecycle hooks.

---

## 28. Metadata File Becomes Large Global Store

### Type

Scalability issue

### Unwanted Behavior

Single JSON file stores timestamps for all notes.

Large vaults:

* slow startup
* expensive writes
* high memory churn

### Code

```ts
timestamps.json
```

### Related Code

```ts
loadMetadata()
saveMetadata()
```

### Potential Fix Direction

Use per-file metadata or indexed storage.

---

# Core Architectural Problem

The plugin treats the editor as:

```text
Array of static DOM lines
```

But modern CodeMirror editors are:

```text
Virtualized reactive editor states
```

This mismatch creates most rendering, synchronization, and scalability bugs.

The proper architecture should rely on:

* CodeMirror decorations
* viewport-aware rendering
* stable line identity tracking
* incremental updates
* cached metadata state
