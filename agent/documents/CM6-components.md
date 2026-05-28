# Obsidian Plugin Components with CodeMirror + React

## Overview

Obsidian uses CodeMirror 6 (CM6) as its editor engine.

Custom editor components are typically implemented using:

* CodeMirror decorations
* WidgetType
* ViewPlugin
* React mounted inside widget DOM nodes

The important design philosophy is:

```txt
markdown text = canonical state
widgets/components = derived render output
```

Widgets are not stored in markdown.

Markdown only stores:

* anchors
* serialized identifiers
* lightweight syntax

The plugin derives UI from markdown + external/plugin state.

---

# Component Type 1 — Regex Decoration Component

## Name

Regex Decoration Component

---

## Short Description

A component that decorates existing markdown text by adding custom CSS classes without replacing the text itself.

Uses:

* Decoration.mark()

The markdown remains:

* editable
* selectable
* searchable
* visible

Only rendering/styling changes.

---

## Intention and Design Philosophy

This matches the CodeMirror philosophy:

* editor text remains source of truth
* rendering is layered on top
* UI should be derived from document state
* visual augmentation should not mutate underlying markdown

Obsidian plugin developers commonly use this for:

* syntax highlighting
* inline metadata
* semantic annotations
* mentions
* tags
* references

---

## Goal / Purpose

Enhance editor readability while preserving markdown.

The user still edits raw markdown directly.

---

## Typical Use Cases

| Use Case              | Example           |
| --------------------- | ----------------- |
| Mention highlighting  | `@john`           |
| Custom inline tags    | `#urgent`         |
| Metadata highlighting | `priority:: high` |
| Semantic styling      | `TODO:`           |

---

# Use Case X

## Goal

Highlight all `@mentions`.

Markdown:

```md
Hello @john
```

Rendered editor:

```txt
Hello @john
```

But visually styled with:

* color
* background
* border
* font changes

The markdown remains unchanged.

---

# Component Architecture

```txt
Markdown document
        ↓
Regex scanner
        ↓
Find matching ranges
        ↓
Decoration.mark()
        ↓
CSS classes added
        ↓
Styled editor output
```

---

# Component Example

## Regex

```ts
const mentionRegex = /@\w+/g;
```

---

## Decoration

```ts
import { Decoration } from "@codemirror/view";

const mentionDecoration = Decoration.mark({
  class: "cm-mention"
});
```

---

## Decoration Builder

```ts
import { RangeSetBuilder } from "@codemirror/state";

function buildDecorations(view) {
  const builder = new RangeSetBuilder();

  const text = view.state.doc.toString();

  let match;

  while ((match = mentionRegex.exec(text)) !== null) {
    builder.add(
      match.index,
      match.index + match[0].length,
      mentionDecoration
    );
  }

  return builder.finish();
}
```

---

## ViewPlugin

```ts
import {
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate
} from "@codemirror/view";

const mentionPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged) {
        this.decorations = buildDecorations(update.view);
      }
    }
  },
  {
    decorations: v => v.decorations
  }
);
```

---

## CSS

```css
.cm-mention {
  color: orange;
  font-weight: bold;
  background: rgba(255, 165, 0, 0.15);
  border-radius: 4px;
  padding: 0 2px;
}
```

---

# Characteristics

## Advantages

* Simple
* Fast
* Native CM6 workflow
* No React required
* Keeps markdown visible/editable

## Limitations

* No custom DOM structure
* No interactive UI
* Only visual styling

---

# Component Type 2 — Widget Replacement Component

## Name

Widget Replacement Component

---

## Short Description

A component that replaces markdown syntax with a custom rendered UI.

Uses:

* WidgetType
* Decoration.replace()

The rendered component may contain:

* data not stored in markdown
* React UI
* computed/external state
* dynamic classes
* interactive controls

---

## Intention and Design Philosophy

This is how advanced Obsidian plugins implement:

* embeds
* dashboards
* cards
* kanban views
* previews
* live widgets

The markdown acts as:

* anchor
* identifier
* serialized state

The visual component is ephemeral render output.

---

## Goal / Purpose

Allow rich UI while preserving markdown portability.

The markdown remains minimal.

The plugin computes/render rich visual state dynamically.

---

## Typical Use Cases

| Use Case           | Example          |
| ------------------ | ---------------- |
| User cards         | `[[user:john]]`  |
| Stock widgets      | `[[stock:AAPL]]` |
| Kanban boards      | `kanban`         |
| Interactive embeds | `[[video:xyz]]`  |
| AI previews        | `[[ai:summary]]` |

---

# Use Case X

## Goal

Render a rich user card from:

```md
[[user:john]]
```

The markdown only stores:

* identity
* anchor token

The rendered component shows:

* display name
* status
* avatar
* online state

These values are NOT stored in markdown.

---

# Component Architecture

```txt
Markdown token
       ↓
Regex parser
       ↓
Extract identifier
       ↓
Plugin cache / external state
       ↓
WidgetType
       ↓
React component mounted
       ↓
Rendered UI
```

---

# Important Design Principle

The widget is regenerated whenever markdown changes.

The widget itself is NOT the source of truth.

---

# Component Example

## Markdown

```md
[[user:john]]
```

---

# React Component

```tsx
type UserCardProps = {
  name: string;
  status: string;
  online: boolean;
};

export function UserCard(props: UserCardProps) {
  return (
    <div
      className={
        props.online
          ? "user-card online"
          : "user-card offline"
      }
    >
      <div className="user-name">
        {props.name}
      </div>

      <div className="user-status">
        {props.status}
      </div>
    </div>
  );
}
```

---

# WidgetType

```ts
import { WidgetType } from "@codemirror/view";
import { createRoot } from "react-dom/client";

class UserWidget extends WidgetType {
  constructor(readonly userData) {
    super();
  }

  eq(other) {
    return (
      other.userData.name === this.userData.name &&
      other.userData.status === this.userData.status &&
      other.userData.online === this.userData.online
    );
  }

  toDOM() {
    const el = document.createElement("div");

    const root = createRoot(el);

    root.render(
      <UserCard
        name={this.userData.name}
        status={this.userData.status}
        online={this.userData.online}
      />
    );

    el.__reactRoot = root;

    return el;
  }

  destroy(dom) {
    dom.__reactRoot?.unmount();
  }
}
```

---

# Decoration Builder

```ts
import { Decoration } from "@codemirror/view";
import { RangeSetBuilder } from "@codemirror/state";

const userRegex = /\[\[user:(.*?)\]\]/g;

function buildDecorations(view, userStore) {
  const builder = new RangeSetBuilder();

  const text = view.state.doc.toString();

  let match;

  while ((match = userRegex.exec(text)) !== null) {
    const username = match[1];

    const userData = userStore.get(username);

    builder.add(
      match.index,
      match.index + match[0].length,
      Decoration.replace({
        widget: new UserWidget(userData)
      })
    );
  }

  return builder.finish();
}
```

---

# ViewPlugin

```ts
import {
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate
} from "@codemirror/view";

const userWidgetPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildDecorations(
        view,
        window.userStore
      );
    }

    update(update: ViewUpdate) {
      if (update.docChanged) {
        this.decorations = buildDecorations(
          update.view,
          window.userStore
        );
      }
    }
  },
  {
    decorations: v => v.decorations
  }
);
```

---

# CSS

```css
.user-card {
  border-radius: 8px;
  padding: 8px;
  margin: 2px 0;
  font-size: 13px;
}

.user-card.online {
  background: rgba(0, 255, 0, 0.1);
}

.user-card.offline {
  background: rgba(255, 0, 0, 0.1);
}

.user-name {
  font-weight: bold;
}

.user-status {
  opacity: 0.7;
}
```

---

# Characteristics

## Advantages

* Rich UI
* External/computed state
* React ecosystem
* Interactive components
* Complex layouts

## Limitations

* More complex lifecycle
* React mount/unmount handling
* Widgets are ephemeral
* Inline editing is difficult

---

# Why React Is Used

React is commonly used because widgets often require:

* local UI state
* menus
* forms
* interactions
* reusable components
* complex rendering

However:

CodeMirror still owns:

* positioning
* rendering lifecycle
* editor synchronization

React only owns:

* internal component rendering

---

# Common Ecosystem Pattern

The mature architecture most advanced plugins follow is:

```txt
Markdown
    ↓
Parser
    ↓
Decoration builder
    ↓
WidgetType
    ↓
React mount
    ↓
Interactive component
```

---

# Critical Concept

CodeMirror widgets are NOT editor content.

They are visual projections derived from markdown.

This distinction is fundamental to:

* CM6 architecture
* Obsidian plugin development
* markdown-native editor design



# Component Type 3 — Reactive Gutter Components

## Name

Reactive Gutter Component

---

## Short Description

A component rendered inside the CodeMirror gutter.

The gutter is the editor region to the left of text lines.

Typical gutter content includes:

* line numbers
* folding arrows
* breakpoints
* diagnostics
* icons
* status indicators

Custom gutter components allow plugins to attach reactive UI to specific lines without modifying markdown content.

The gutter component content is:

* NOT stored in markdown
* derived dynamically
* regenerated on editor updates

---

# What Is the Gutter

In CodeMirror 6, the gutter is a dedicated rendering layer adjacent to editor lines.

Visual structure:

```txt id="skd9d3"
┌──────────┬──────────────────────┐
│ GUTTER   │ EDITOR CONTENT       │
├──────────┼──────────────────────┤
│ ●        │ # Heading            │
│ ⚠        │ TODO: Fix issue      │
│ ✓        │ Finished task        │
└──────────┴──────────────────────┘
```

The gutter is NOT markdown content.

It is a separate rendering system.

---

# Intention and Design Philosophy

The gutter exists for:

* line-oriented metadata
* diagnostics
* structural controls
* navigation
* lightweight reactive UI

The philosophy is:

```txt id="f6g11v"
document lines
      ↓
derived editor metadata
      ↓
gutter rendering
```

The gutter should:

* augment editor context
* remain lightweight
* avoid mutating markdown
* visually align with lines

---

# Goal / Purpose

Allow plugins to attach:

* indicators
* badges
* stateful markers
* interactive controls
* diagnostics
* status displays

to editor lines dynamically.

---

# Typical Use Cases

| Use Case           | Example               |
| ------------------ | --------------------- |
| TODO status        | checkbox beside tasks |
| Diagnostics        | warning/error icons   |
| Git indicators     | modified line markers |
| AI annotations     | confidence score      |
| Live collaboration | user cursors          |
| Execution state    | running/passed icons  |

---

# Use Case X

## Goal

Display a reactive task-status indicator beside markdown TODOs.

Markdown:

```md id="6ljb0v"
- [ ] Buy milk
- [x] Finished task
```

Rendered gutter:

```txt id="xyrh88"
○  - [ ] Buy milk
✓  - [x] Finished task
```

The icons are:

* NOT in markdown
* computed dynamically
* rendered separately
* updated when markdown changes

---

# Important Architectural Difference

Unlike inline widgets:

```txt id="dy1l22"
inline widget
    ↓
attached to text ranges
```

Gutter components are:

```txt id="zrmq1o"
gutter marker
    ↓
attached to line positions
```

The unit of rendering becomes:

* lines
* line metadata
* editor structure

not inline text ranges.

---

# Main Ways To Implement Gutter Components

There are multiple approaches.

---

# Approach 1 — gutter() Extension (Canonical CM6 Method)

## Best For

* real gutter UI
* line-based components
* scalable reactive markers

This is the standard CodeMirror gutter architecture.

---

# Architecture

```txt id="2r3gcb"
Document
    ↓
Line analysis
    ↓
GutterMarker generation
    ↓
gutter()
    ↓
Rendered gutter UI
```

---

# Core APIs

Uses:

* gutter()
* GutterMarker
* RangeSet
* line positions

---

# Example Architecture

```txt id="8f1d8o"
markdown line
      ↓
line parser
      ↓
generate marker
      ↓
render gutter DOM
```

---

# Example — Reactive TODO Gutter

---

## Markdown

```md id="0rtbxv"
- [ ] Buy milk
- [x] Completed task
```

---

# GutterMarker

```ts id="kksq3f"
import { GutterMarker } from "@codemirror/view";

class TodoMarker extends GutterMarker {
  constructor(readonly checked: boolean) {
    super();
  }

  toDOM() {
    const el = document.createElement("div");

    el.className = this.checked
      ? "todo-gutter checked"
      : "todo-gutter unchecked";

    el.textContent = this.checked
      ? "✓"
      : "○";

    return el;
  }
}
```

---

# Marker Builder

```ts id="zdvrlr"
import {
  RangeSetBuilder
} from "@codemirror/state";

function buildMarkers(view) {
  const builder = new RangeSetBuilder();

  for (const line of view.state.doc.iterLines()) {
    const lineNumber =
      view.state.doc.lineAt(
        view.state.doc.line(line.from).from
      );

    const text = line.text;

    if (text.startsWith("- [ ]")) {
      builder.add(
        line.from,
        line.from,
        new TodoMarker(false)
      );
    }

    if (text.startsWith("- [x]")) {
      builder.add(
        line.from,
        line.from,
        new TodoMarker(true)
      );
    }
  }

  return builder.finish();
}
```

---

# Gutter Extension

```ts id="8fk8fd"
import {
  gutter
} from "@codemirror/view";

const todoGutter = gutter({
  class: "cm-todo-gutter",

  markers(view) {
    return buildMarkers(view);
  }
});
```

---

# CSS

```css id="13oxr7"
.cm-todo-gutter {
  width: 24px;
}

.todo-gutter {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 100%;
  color: var(--text-muted);
}

.todo-gutter.checked {
  color: limegreen;
}

.todo-gutter.unchecked {
  color: orange;
}
```

---

# Characteristics

## Advantages

* native CM6 approach
* efficient
* line-aware
* scalable
* excellent performance

## Limitations

* line-oriented only
* less flexible than inline widgets
* constrained layout area

---

# Approach 2 — React Mounted Inside Gutter Markers

## Best For

* interactive gutter controls
* dynamic UI
* menus
* stateful indicators

This is the advanced ecosystem pattern.

---

# Philosophy

CodeMirror owns:

* positioning
* line synchronization
* lifecycle

React owns:

* internal rendering
* interactions
* state

---

# Architecture

```txt id="x95twv"
GutterMarker
      ↓
DOM container
      ↓
React mount
      ↓
interactive gutter component
```

---

# React Example

---

## React Component

```tsx id="3y8bwl"
type StatusProps = {
  status: "idle" | "running" | "error";
};

export function StatusDot(props: StatusProps) {
  return (
    <div
      className={`status-dot ${props.status}`}
    />
  );
}
```

---

# GutterMarker with React

```ts id="ukj4ic"
import { GutterMarker } from "@codemirror/view";
import { createRoot } from "react-dom/client";

class StatusMarker extends GutterMarker {
  constructor(readonly status) {
    super();
  }

  toDOM() {
    const el = document.createElement("div");

    const root = createRoot(el);

    root.render(
      <StatusDot status={this.status} />
    );

    el.__reactRoot = root;

    return el;
  }

  destroy(dom) {
    dom.__reactRoot?.unmount();
  }
}
```

---

# CSS

```css id="a3pdjy"
.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
}

.status-dot.idle {
  background: gray;
}

.status-dot.running {
  background: dodgerblue;
}

.status-dot.error {
  background: crimson;
}
```

---

# Why This Is Popular

This pattern is common because gutter UI often needs:

* hover states
* menus
* click handlers
* animations
* dynamic rendering

React simplifies:

* composition
* component reuse
* local state
* rendering logic

---

# Important Lifecycle Detail

Gutter markers are ephemeral.

CodeMirror may:

* recreate markers
* recycle DOM
* rerender frequently

Therefore:

DO NOT:

* store authoritative state in gutter DOM
* mutate DOM permanently

DO:

* derive marker state from:

  * markdown
  * plugin cache
  * editor state
  * external stores

---

# Approach 3 — Line Decorations Simulating Gutters

## Best For

* pseudo-gutter UI
* inline left-side badges
* custom layouts

Instead of true gutters, plugins sometimes render left-aligned widgets inside lines.

Example:

```txt id="ng2i4m"
[AI] This paragraph...
```

implemented as:

* line decoration
* positioned element
* negative margin/flex layout

---

# Why Use This

True gutters are:

* structurally constrained
* fixed-position
* line-oriented

Inline fake gutters allow:

* arbitrary layout
* larger components
* floating side panels

---

# Common Tradeoff

| True Gutter        | Fake Gutter         |
| ------------------ | ------------------- |
| Native CM6         | More flexible       |
| Better performance | More layout freedom |
| Line metadata      | Rich UI             |
| Lightweight        | Heavier rendering   |

---

# Reactive Update Model

All approaches generally follow:

```txt id="v1zt7d"
markdown changes
      ↓
editor update
      ↓
recompute gutter markers
      ↓
rerender gutter UI
```

The gutter content is always:

* derived
* ephemeral
* synchronized to editor state

---

# Important Concept

Gutter components are NOT editor content.

They are:

* editor metadata projections
* structural annotations
* visual overlays tied to lines

This is a core CodeMirror architectural principle.
