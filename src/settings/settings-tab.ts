import {
  App,
  Notice,
  normalizePath,
  PluginSettingTab,
  type Setting,
  type SettingDefinitionItem,
  type TFile,
} from "obsidian";
import type CardwrightPlugin from "../main";
import { copySystemIntoVault } from "../ui/copy-system";
import { SystemFileSuggest } from "../ui/system-file-suggest";
import { t } from "../ui/strings";
import { entriesAfterAdd, entriesAfterToggle } from "./system-registry";
import type { CardwrightSettings, SystemEntry } from "./types";

/*
 * The settings page: the system registry, then four preferences, as
 * definitions Obsidian renders and indexes for its settings search.
 *
 * Every registered system is one row — its name as its document says it
 * now, whatever its switch says, where it comes from, its switch, and
 * under it every message loading it produced, in the library's own
 * words, so a duplicate id shows its error on both rows and a broken
 * vault system says what is wrong with it. A bundled row offers *Copy into
 * vault*; a vault row *Remove*. A vault system is added by its root
 * document, read and checked on the spot, and either registered or refused
 * with the messages under the field. The registry rows are drawn by hand;
 * the preferences are plain controls on `plugin.settings`.
 */
export class CardwrightSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: CardwrightPlugin
  ) {
    super(app, plugin);
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    const { manifest, settings } = this.plugin;
    return [
      // The plugin's name and installed version, from the manifest, so a
      // beta build identifies itself where the user looks for it.
      {
        name: manifest.name,
        desc: t("settings.version", { version: manifest.version }),
        searchable: false,
      },
      // The way in for someone who has never seen a card: a sample note,
      // created and opened, without the command palette.
      {
        type: "group",
        heading: t("settings.start.heading"),
        items: [
          {
            name: t("settings.start.name"),
            desc: t("settings.start.desc"),
            render: (row: Setting) => {
              this.startButton(row, t("sample.create"), () => this.plugin.createSample());
            },
          },
          {
            name: t("settings.start.deck-name"),
            desc: t("settings.start.deck-desc"),
            render: (row: Setting) => {
              this.startButton(row, t("sample.create-deck"), () =>
                this.plugin.createSampleDeck()
              );
            },
          },
        ],
      },
      {
        type: "group",
        heading: t("settings.systems.heading"),
        items: [
          // A row of description only. Obsidian skips a nameless row with
          // nothing to render, so it draws its text itself.
          {
            name: "",
            searchable: false,
            render: (row: Setting) => {
              row.setDesc(t("settings.systems.desc"));
            },
          },
          ...settings.systems.map((entry) => ({
            name: entry.id,
            render: (row: Setting) => this.systemRow(row, entry),
          })),
          {
            name: t("settings.add.name"),
            desc: t("settings.add.desc"),
            render: (row: Setting) => this.addField(row),
          },
        ],
      },
      {
        type: "group",
        heading: t("settings.preferences.heading"),
        items: [
          {
            name: t("settings.preview-height.name"),
            desc: t("settings.preview-height.desc"),
            control: {
              type: "number",
              key: "previewHeight",
              min: 1,
            },
          },
          {
            name: t("settings.paper-background.name"),
            desc: t("settings.paper-background.desc"),
            control: {
              type: "dropdown",
              key: "paperBackground",
              options: {
                textured: t("settings.paper-background.textured"),
                plain: t("settings.paper-background.plain"),
              },
            },
          },
          {
            name: t("settings.open-in.name"),
            desc: t("settings.open-in.desc"),
            control: {
              type: "dropdown",
              key: "openIn",
              options: {
                tab: t("settings.open-in.tab"),
                "split-right": t("settings.open-in.split-right"),
                "split-down": t("settings.open-in.split-down"),
                window: t("settings.open-in.window"),
              },
            },
          },
          {
            name: t("settings.language.name"),
            desc: t("settings.language.desc"),
            control: {
              type: "dropdown",
              key: "language",
              options: {
                auto: t("settings.language.auto"),
                en: t("settings.language.en"),
                de: t("settings.language.de"),
              },
            },
          },
        ],
      },
    ];
  }

  /**
   * A preference changed. Saved through the plugin, which also hands the
   * library its entries and settles the interface language.
   */
  override async setControlValue(key: string, value: unknown): Promise<void> {
    Object.assign(this.plugin.settings, { [key]: value } as Partial<CardwrightSettings>);
    await this.plugin.saveSettings();
    // The page is in the language it was drawn in; draw it again.
    if (key === "language") this.update();
  }

  /**
   * A *Getting started* button: runs `create`, which opens a note. Settings
   * in a window of their own would stay in front of it, so once the note
   * is there that window closes — not before: the pickers open in the
   * window that was active.
   */
  private startButton(
    row: Setting,
    label: string,
    create: () => Promise<TFile | undefined>
  ): void {
    row.addButton((button) => {
      button
        .setButtonText(label)
        .setCta()
        .onClick(() => {
          const win = this.containerEl.win;
          void create().then((file) => {
            if (file && win !== window) win.close();
          });
        });
    });
  }

  private systemRow(row: Setting, entry: SystemEntry): void {
    row.setClass("cs-system-row");
    // The name, and beside it the id a note writes in `system:`. Set as one,
    // since `setName` replaces the element's content.
    const name = (text: string): void => {
      row.setName(text);
      row.nameEl.createSpan({ cls: "cs-system-id", text: entry.id });
    };
    name(entry.id);
    // A block, not `=> name(text)` returning a component: every Obsidian
    // component has a `then(cb)` for chaining, so a promise resolved with
    // one is resolved with a thenable that resolves with itself — an
    // endless microtask loop no debugger can interrupt.
    void this.plugin.systems.nameOf(entry).then((text) => {
      name(text);
    });
    row.setDesc(
      entry.type === "bundled"
        ? t("settings.system.bundled")
        : t("settings.system.file", { path: entry.path })
    );
    row.addToggle((toggle) =>
      toggle.setValue(entry.active).onChange(async (value) => {
        // Switching on takes the id: any other entry claiming it goes off.
        this.plugin.settings.systems = entriesAfterToggle(
          this.plugin.settings.systems,
          entry,
          value
        );
        await this.plugin.saveSettings();
        this.update();
      })
    );
    if (entry.type === "bundled") {
      row.addButton((button) =>
        button
          .setButtonText(t("settings.system.copy"))
          .onClick(() => void this.copy(entry))
      );
    } else {
      row.addButton((button) =>
        button
          .setButtonText(t("settings.system.remove"))
          .setDestructive()
          .onClick(async () => {
            this.plugin.settings.systems = this.plugin.settings.systems.filter(
              (candidate) => candidate !== entry
            );
            await this.plugin.saveSettings();
            this.update();
          })
      );
    }
    // Under the description, which `setDesc` replaces whenever Obsidian
    // draws the page again; anything else added to the row would pile up.
    const messages = row.descEl.createEl("ul", { cls: "cs-system-messages" });
    if (!entry.active) return;
    void this.plugin.systems.load(entry.id).then((result) => {
      for (const message of result.messages) messages.createEl("li", { text: message });
    });
  }

  /** The bundled system, loaded whatever its switch says, handed to the copy dialog. */
  private async copy(entry: SystemEntry): Promise<void> {
    const result = await this.plugin.systems.loadBundled(entry.id);
    if (!result.system) return;
    copySystemIntoVault(
      {
        app: this.app,
        entries: () => this.plugin.settings.systems,
        save: async (entries) => {
          this.plugin.settings.systems = entries;
          await this.plugin.saveSettings();
          this.update();
        },
        inspect: (path) => this.plugin.systems.inspectVaultDocument(path),
      },
      result.system
    );
  }

  private addField(setting: Setting): void {
    let typed = "";
    setting
      .setClass("cs-system-row")
      .setName(t("settings.add.name"))
      .setDesc(t("settings.add.desc"));
    const messages = setting.descEl.createEl("ul", { cls: "cs-system-messages" });
    setting.addText((text) => {
      text
        .setPlaceholder(t("settings.add.placeholder"))
        .onChange((value) => (typed = value));
      new SystemFileSuggest(this.app, text.inputEl);
    });
    setting.addButton((button) =>
      button
        .setButtonText(t("settings.add.button"))
        .setCta()
        .onClick(async () => {
          messages.empty();
          const path = normalizePath(typed.trim());
          if (!path || path === "/") {
            messages.createEl("li", { text: t("settings.add.no-file") });
            return;
          }
          if (
            this.plugin.settings.systems.some(
              (entry) => entry.type === "vault" && entry.path === path
            )
          ) {
            messages.createEl("li", { text: t("settings.add.already", { path }) });
            return;
          }
          const verdict = await this.plugin.systems.inspectVaultDocument(path);
          if (!verdict.id) {
            for (const message of verdict.messages)
              messages.createEl("li", { text: message });
            return;
          }
          const { entries, switchedOff } = entriesAfterAdd(
            this.plugin.settings.systems,
            verdict.id,
            path
          );
          this.plugin.settings.systems = entries;
          await this.plugin.saveSettings();
          new Notice(t("settings.add.registered", { id: verdict.id, path }));
          if (switchedOff.length > 0) {
            new Notice(
              t("settings.add.replaced", { id: verdict.id, count: switchedOff.length })
            );
          }
          this.update();
        })
    );
  }
}
