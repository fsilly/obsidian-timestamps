import { App, MarkdownView, Plugin, PluginSettingTab, Setting } from 'obsidian'
import { EditorView, ViewPlugin, PluginValue, ViewUpdate } from '@codemirror/view'
import { Store } from './store'
import { setGutterDebug, setGutterLocale, timestampGutter } from './gutter'
import { buildInitialState, reconcileState } from './tracker'
import { PluginSettings, DEFAULT_SETTINGS } from './types'
import { hashText } from './utils'

function log(debug: boolean, ...args: unknown[]) {
  if (debug) console.log('[timestamps]', ...args)
}

export default class TimestampPlugin extends Plugin {
  store: Store
  settings: PluginSettings = { ...DEFAULT_SETTINGS }

  private activeFilePath = ''
  private activeFileText = ''
  private pendingUndoRedo = false
  private debounceTimer: number | null = null
  private editorView: EditorView | null = null

  async onload() {
    const dir = this.manifest.dir ?? '.'
    this.store = new Store(dir)
    await this.loadSettings()
    this.syncSettings()
    await this.store.load(this.app)

    log(this.settings.debug, 'plugin loaded — dir:', dir, 'files:', Object.keys(this.store.data.files).length)

    this.addSettingTab(new TimestampSettingTab(this.app, this))

    const plugin = this
    this.registerEditorExtension(
      ViewPlugin.fromClass(class implements PluginValue {
        update(update: ViewUpdate) {
          plugin.editorView = update.view
          if (!update.docChanged) return
          log(plugin.settings.debug, 'doc changed — transactions:', update.transactions.length)
          plugin.handleDocChange(update)
        }
      }),
    )

    this.registerEditorExtension(
      timestampGutter((lineText: string) => {
        const entry = plugin.store.data.files[plugin.activeFilePath]
        if (!entry) return null
        const h = hashText(lineText)
        for (const id of Object.keys(entry.staged.lines)) {
          const node = entry.staged.lines[id]
          if (node.hash === h) return node.ts
        }
        return null
      }),
    )

    const style = document.createElement('style')
    style.textContent = `
      .cm-ts-gutter { width: 48px; }
      .ts-gutter-cell {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 0 4px;
        width: 100%;
        height: 100%;
      }
      .ts-gutter-label {
        font-family: var(--font-monospace);
        font-size: 11px;
        color: var(--text-faint);
        white-space: nowrap;
      }
    `
    document.head.appendChild(style)
  }

  async onunload() {
    log(this.settings.debug, 'plugin unloading')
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
      log(this.settings.debug, 'undo/redo detected for', path)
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

    let updateType: string

    if (entry.committed.revision === 0) {
      updateType = 'initial-build'
      const file = this.app.vault.getFileByPath(path)
      const ts = file ? file.stat.ctime : Date.now()
      entry.committed = buildInitialState(textLines, ts)
    } else if (this.pendingUndoRedo) {
      updateType = 'undo-redo'
      this.pendingUndoRedo = false
      entry.staged = reconcileState(entry.committed, textLines)
    } else {
      updateType = 'incremental'
      entry.staged = reconcileState(entry.staged, textLines)
    }

    entry.staged.updatedAt = Date.now()
    log(this.settings.debug, 'processFile — path:', path, 'type:', updateType, 'lines:', textLines.length, 'revision:', entry.staged.revision)
    await this.store.save(this.app, updateType)

    this.editorView?.dispatch({})
  }

  private async loadSettings() {
    const saved = await this.loadData()
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved)
  }

  private syncSettings() {
    this.store.debug = this.settings.debug
    setGutterDebug(this.settings.debug)
    setGutterLocale(this.settings.locale)
  }

  async saveSettings() {
    await this.saveData(this.settings)
    this.syncSettings()
    log(this.settings.debug, 'settings saved — debug:', this.settings.debug, 'debounceMs:', this.settings.debounceMs, 'locale:', this.settings.locale)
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

    new Setting(containerEl)
      .setName('Debug mode')
      .setDesc('Enable verbose logging to the developer console')
      .addToggle(toggle =>
        toggle
          .setValue(this.plugin.settings.debug)
          .onChange(async val => {
            this.plugin.settings.debug = val
            await this.plugin.saveSettings()
          }),
      )

    new Setting(containerEl)
      .setName('Timestamp locale')
      .setDesc('Locale for time formatting (e.g. en-US, de-DE, fr-FR). Leave empty to use your system locale.')
      .addText(text =>
        text
          .setValue(this.plugin.settings.locale)
          .setPlaceholder(navigator.language)
          .onChange(async val => {
            this.plugin.settings.locale = val
            await this.plugin.saveSettings()
          }),
      )
  }
}
