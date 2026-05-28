import { PluginSettingTab, Setting, App, Plugin } from 'obsidian'
import type { TimestampSettings } from './types'

export class SettingsManager extends PluginSettingTab {
  constructor(
    app: App,
    private plugin: Plugin,
    private settings: TimestampSettings,
    private onSettingsChange: (settings: TimestampSettings) => void,
  ) {
    super(app, plugin)
  }

  display(): void {
    const { containerEl } = this
    containerEl.empty()

    containerEl.createEl('h2', { text: 'Timestamps Settings' })

    new Setting(containerEl)
      .setName('Enable timestamps')
      .setDesc('Show per-line last-edited timestamps')
      .addToggle((toggle) =>
        toggle
          .setValue(this.settings.enabled)
          .onChange((value) => {
            this.settings.enabled = value
            this.onSettingsChange(this.settings)
          }),
      )

    new Setting(containerEl)
      .setName('Relative time')
      .setDesc('Show times as "2m ago" instead of absolute dates')
      .addToggle((toggle) =>
        toggle
          .setValue(this.settings.relativeTime)
          .onChange((value) => {
            this.settings.relativeTime = value
            this.onSettingsChange(this.settings)
          }),
      )

    new Setting(containerEl)
      .setName('Save interval')
      .setDesc('How often to save timestamps to disk (ms)')
      .addSlider((slider) =>
        slider
          .setLimits(500, 10000, 100)
          .setValue(this.settings.debounceMs)
          .setDynamicTooltip()
          .onChange((value) => {
            this.settings.debounceMs = value
            this.onSettingsChange(this.settings)
          }),
      )

    new Setting(containerEl)
      .setName('Granularity')
      .setDesc('Track timestamps per line or per paragraph block')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('line', 'Per line')
          .addOption('paragraph', 'Per paragraph')
          .setValue(this.settings.granularity)
          .onChange((value: 'line' | 'paragraph') => {
            this.settings.granularity = value
            this.onSettingsChange(this.settings)
          }),
      )

    new Setting(containerEl)
      .setName('Ignore whitespace changes')
      .setDesc('Do not update timestamps for whitespace-only edits')
      .addToggle((toggle) =>
        toggle
          .setValue(this.settings.ignoreWhitespace)
          .onChange((value) => {
            this.settings.ignoreWhitespace = value
            this.onSettingsChange(this.settings)
          }),
      )
  }
}
