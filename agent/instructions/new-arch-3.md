# 1. Goal, edge cases, features, fast-diff (short)

## Goal

Build an Obsidian plugin that continuously tracks edits in Markdown files and maintains a **persistent per-line metadata store** stored in a visible JSON file.

The system must:

* detect file edits in real time
* assign stable IDs per line
* track line-level timestamps + hashes
* support mid-file insertions and edits
* remain debuggable via a human-readable JSON state file

---

## Core features

* Live tracking of Markdown edits in Obsidian
* Stable line identity across edits
* Incremental update of a JSON metadata file
* Support for:
  * insertions (including mid-file)
  * deletions
  * edits
* Debug-friendly persistence (JSON stored in vault)

---

## fast-diff role

google-diff-match-patch is used as:

* reconciliation tool (NOT primary event source)
* periodic validation of internal model vs actual document
* fallback recovery mechanism when drift is detected

---

# 2. Chosen architecture

## Data structure (final direction discussed)

### Core model: linked-line graph (doubly linked list)

Each line is a node:

```ts
LineNode {
  id: string
  text: string
  ts: number
  hash: string
  prev: string | null
  next: string | null
}
```

---

### File state

```json
{
  "version": 1,
  "files": {
    "Notes/example.md": "staged"|"committed": {
      "fileId": "f_k29x",
	  "updatedAt": 1779999999999,
      "revision": 84,
      "head": "l_1",
      "lines": {
        "l_1": { "text": "...", "next": "l_2", "prev": null },
        "l_2": { "text": "...", "next": "l_3", "prev": "l_1" },
        "l_3": { "text": "...", "next": null, "prev": "l_2" }
      }
    }
  }
}
```

---

## Key architectural principle

> Line order is not positional (array-based), but relational (node graph)

---

## Update flow

1. CodeMirror emits update() -> first checks if the file being edited by the user is tracked by the plugin (meaning the JSON file), if not then creates every node and feed them the obsidian file creation timestamp to the `committed` revision. Then, categorize user update() input as "redo" "undo" or "edit". Then save the current state of the text file in a variable (and update it as the udpate() function is call, find the cleanest and most reliable and fastest way to do it, if its simple then its good, it must not involve file being saved or not)
2. Wait for Xs when user stops typing, it will trigger a function call. X being defined in plugin settings
3. This function will generate the nodes & graph of the previously saved variable corresponding to the new state of the file without timestamps.
4. This function will then execute the fast-diff algorithm and propose a revision of the saved graph, applying incremental updates to the revised node graph saving changes under current timestamp -Xs, to the `staged` revision leaving the reference `committed` version unchanged.
5. if user presses undo or redo, ignore the `staged` revision, regenerate it comparing the post-undo or post-redo text with the `commited` revision graph.
