import { Plugin, MarkdownView } from 'obsidian'
import { EditorView } from '@codemirror/view'
import { IDBPersistenceAdapter } from './PersistenceAdapter'
import { TimestampStore } from './TimestampStore'
import { createTimestampExtension } from './EditorExtension'
import { SettingsManager } from './SettingsManager'
import { DEFAULT_SETTINGS } from './types'
import type { TimestampSettings } from './types'

export default class TimestampPlugin extends Plugin {
  private settings: TimestampSettings = DEFAULT_SETTINGS
  private store!: TimestampStore
  private adapter!: IDBPersistenceAdapter

  async onload() {
    this.adapter = new IDBPersistenceAdapter()
    this.store = new TimestampStore(this.adapter, this.settings.debounceMs)
    await this.loadSettings()

    this.addSettingTab(new SettingsManager(this.app, this, this.settings, async (updated) => {
      this.settings = updated
      await this.saveSettings()
      this.store = new TimestampStore(this.adapter, this.settings.debounceMs)
    }))

    this.registerEditorExtension(
      createTimestampExtension(
        this.store,
        (view: EditorView) => this.getFilePathForView(view),
        this.settings,
      ),
    )
  }

  onunload() {
    this.store.flush()
  }

  private getFilePathForView(view: EditorView): string | null {
    let result: string | null = null
    this.app.workspace.iterateRootLeaves((leaf) => {
      if (leaf.view instanceof MarkdownView) {
        const cm = (leaf.view.editor as any).cm as EditorView | undefined
        if (cm === view || cm?.dom === view.dom) {
          result = leaf.view.file?.path ?? null
        }
      }
    })
    return result
  }

  private async loadSettings() {
    const data = await this.loadData()
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data)
  }

  private async saveSettings() {
    await this.saveData(this.settings)
  }
}
