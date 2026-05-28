import { Plugin, MarkdownView } from "obsidian"
import { TimestampStore } from "./TimestampStore"
import { createTimestampExtensions } from "./EditorExtension"
import type { TimestampData } from "./types"

export default class TimestampPlugin extends Plugin {
  private store!: TimestampStore
  private currentFilePath = ""

  async onload() {
    const data = await this.loadData()
    this.store = new TimestampStore(this, data as TimestampData | null)

    const activeView = this.app.workspace.getActiveViewOfType(MarkdownView)
    if (activeView?.file) {
      this.currentFilePath = activeView.file.path
    }

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (leaf) => {
        const view = leaf?.view
        if (view instanceof MarkdownView && view.file) {
          this.currentFilePath = view.file.path
        }
      }),
    )

    this.registerEditorExtension(
      createTimestampExtensions(this.store, () => this.currentFilePath),
    )

    this.app.workspace.onLayoutReady(() => {
      const view = this.app.workspace.getActiveViewOfType(MarkdownView)
      if (view?.file) {
        this.currentFilePath = view.file.path
      }
    })

    this.registerEvent(
      this.app.workspace.on("quit", () => {
        this.store.flush()
      }),
    )

    this.addCommand({
      id: "flush-timestamps",
      name: "Save timestamps now",
      callback: () => {
        this.store.flush()
      },
    })
  }

  async onunload() {
    await this.store.flush()
  }
}
