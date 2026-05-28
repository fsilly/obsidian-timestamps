import { App, Plugin, PluginSettingTab, Setting } from 'obsidian'
import { ViewPlugin, PluginValue, ViewUpdate } from '@codemirror/view'
import { Store } from './store'
import { buildInitialState, reconcileState } from './tracker'
import { PluginSettings, DEFAULT_SETTINGS } from './types'

export default class TimestampPlugin extends Plugin {
  store: Store
  settings: PluginSettings = { ...DEFAULT_SETTINGS }

  private activeFilePath = ''
  private activeFileText = ''
  private pendingUndoRedo = false
  private debounceTimer: number | null = null

  async onload() {
    const dir = this.manifest.dir ?? '.'
    this.store = new Store(dir)
    await this.loadSettings()
    await this.store.load(this.app)

    this.addSettingTab(new TimestampSettingTab(this.app, this))

    const plugin = this
    this.registerEditorExtension(
      ViewPlugin.fromClass(class implements PluginValue {
        update(update: ViewUpdate) {
          if (!update.docChanged) return
          plugin.handleDocChange(update)
        }
      }),
    )
  }

  async onunload() {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer)
    }
  }

  handleDocChange(update: ViewUpdate) {
    const file = this.app.workspace.getActiveFile()
    if (!file || !file.path.endsWith('.md')) return

    const path = file.path
    const text = update.view.state.doc.toString()

    this.activeFilePath = path
    this.activeFileText = text

    const isUndoRedo = update.transactions.some(
      tr => tr.isUserEvent('undo') || tr.isUserEvent('redo'),
    )
    if (isUndoRedo) {
      this.pendingUndoRedo = true
    }

    this.scheduleProcess()
  }

  private scheduleProcess() {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer)
    }
    this.debounceTimer = window.setTimeout(() => {
      this.processFile()
    }, this.settings.debounceMs)
  }

  private async processFile() {
    const path = this.activeFilePath
    if (!path) return

    const entry = this.store.getOrCreateEntry(path)
    const textLines = this.activeFileText.split('\n')

    if (entry.committed.revision === 0) {
      const file = this.app.vault.getFileByPath(path)
      const ts = file ? file.stat.ctime : Date.now()
      entry.committed = buildInitialState(textLines, ts)
    }

    if (this.pendingUndoRedo) {
      this.pendingUndoRedo = false
      entry.staged = reconcileState(entry.committed, textLines)
    } else {
      entry.staged = reconcileState(entry.staged, textLines)
    }

    entry.staged.updatedAt = Date.now()
    await this.store.save(this.app)
  }

  private async loadSettings() {
    const saved = await this.loadData()
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved)
  }

  async saveSettings() {
    await this.saveData(this.settings)
  }
}

class TimestampSettingTab extends PluginSettingTab {
  plugin: TimestampPlugin

  constructor(app: App, plugin: TimestampPlugin) {
    super(app, plugin)
    this.plugin = plugin
  }

  display(): void {
    const { containerEl } = this
    containerEl.empty()
    containerEl.createEl('h2', { text: 'Timestamps Settings' })

    new Setting(containerEl)
      .setName('Debounce delay')
      .setDesc('Milliseconds to wait after typing stops before tracking')
      .addText(text =>
        text
          .setValue(String(this.plugin.settings.debounceMs))
          .onChange(async val => {
            const n = parseInt(val)
            if (!isNaN(n) && n > 0) {
              this.plugin.settings.debounceMs = n
              await this.plugin.saveSettings()
            }
          }),
      )
  }
}
