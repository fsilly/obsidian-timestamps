# Agentic Memory — Initial Build (2026-05-28)

## Project

**obsidian-timestamps** — An Obsidian plugin that continuously tracks edits in Markdown files and maintains a persistent per-line metadata store (timestamps + hashes) in a JSON file.

## Architecture (follows `agent/instructions/new-arch-3.md`)

### Core data model: linked-line graph (doubly linked list)

Each line is a `LineNode` with `id`, `text`, `ts`, `hash`, `prev`, `next`.
Line order is *relational* (prev/next pointers), not positional (array index).
This gives stable line identity across mid-file insertions and edits.

### Two-revision system per file

- **`committed`** — initialized once on first observation using the file's `ctime`. Never mutated after initial creation. Serves as the stable reference for undo/redo recovery.
- **`staged`** — built incrementally on each debounce cycle. On undo/redo, `staged` is recomputed from scratch against `committed` instead.

### Update flow

1. **CodeMirror `update()`** → capture doc text, detect undo/redo via `tr.isUserEvent()`
2. **Debounce** (settings: `debounceMs`, default 2000ms) — reset timer on each keystroke
3. **Process** → run `fast-myers-diff` between stored text (`staged` revision) and current text, produce new `staged` revision with updated timestamps/hashes
4. **Undo/redo** → flag `pendingUndoRedo = true` → next `processFile()` diffs against `committed` instead

### fast-myers-diff role

Used as the reconciliation engine: compares old text (reconstructed from graph) against new text (from editor buffer), returns `[startOld, endOld, startNew, endNew]` change chunks.

### JSON file location

`timestamps.json` lives in the plugin's directory within `.obsidian/`:
`.obsidian/plugins/obsidian-timestamps/timestamps.json`

Uses `app.vault.adapter` (not `vault.read/vault.modify`) since `.obsidian/` is a hidden directory. The path is constructed from `manifest.dir`.

---

## Source files

### `src/types.ts`
- `LineNode` — text, ts, hash, prev, next
- `FileState` — fileId, updatedAt, revision, head, lines map
- `FileEntry` — staged + committed pair
- `VaultStore` — version + files record
- `PluginSettings` — debounceMs
- `DEFAULT_SETTINGS` — debounceMs: 2000

### `src/utils.ts`
- `generateId(prefix)` — random 6-char alphanumeric ID (`l_a3b8k`, `f_x2m9p`)
- `hashText(text)` — djb2 hash → base36 string

### `src/store.ts`
- `Store` class — loads/saves `timestamps.json` via `app.vault.adapter`
- Constructor takes `pluginDir` (from `manifest.dir`)
- `getOrCreateEntry(path)` — lazy-initializes staged+committed for a file path

### `src/tracker.ts`
- `getLineOrder(state)` — traverses linked list from head, returns ordered ID array
- `getTextLines(state)` — maps ordered IDs to text array
- `buildInitialState(text, ts)` — builds full graph from scratch (used on first observation)
- `reconcileState(state, newText)` — core diff+patch logic:
  1. Extract old text from graph
  2. Run `fast-myers-diff` between old and new text
  3. Build new graph: unchanged lines cloned, edited lines keep IDs with new timestamps, inserted lines get new IDs, deleted lines dropped
  4. Rebuild all prev/next pointers

### `src/main.ts`
- `TimestampPlugin` — extends `Plugin`
- Registers a `ViewPlugin.fromClass` closure that captures `docChanged` events
- Undo/redo detection via `tr.isUserEvent('undo')` / `tr.isUserEvent('redo')`
- Debounced `processFile()` writes `staged` to store
- Settings tab for debounce delay

## Edge cases handled

- **Empty files**: `head: null`, `lines: {}` — reconcile works with empty arrays
- **Non-.md files**: filtered out in `handleDocChange`
- **First observation**: `committed.revision === 0` triggers `buildInitialState` with `file.stat.ctime`
- **Undo/redo during debounce**: flag is set, next `processFile` uses committed as base
- **Equal text (no diff)**: `reconcileState` returns the state unchanged
- **Line edit vs structural change**: `oldCount === newCount` → edit-in-place (keep ID, update ts/hash); otherwise → delete old + insert new

## Key design decisions

- File data stored in `.obsidian/plugins/obsidian-timestamps/timestamps.json` (hidden from user's vault browsing)
- Uses `app.vault.adapter` for I/O (works reliably inside `.obsidian/`)
- `manifest.dir` used to resolve plugin directory path relative to vault root
- `timestamps.json` added to `.gitignore` (runtime data, not source)
- Plugin manifest updated from `sample-plugin` to `obsidian-timestamps`
- No lazy-loaded imports or code splitting — single bundle via esbuild

## Future considerations (not implemented)

- Committing staged → committed on file save
- Visual indicators in the editor (gutter markers for timestamps)
- Query/timeline UI for browsing line history
- Handling file renames (currently keyed by path)
