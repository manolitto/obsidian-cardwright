import {
  getLanguage,
  MarkdownView,
  Notice,
  Platform,
  Plugin,
  requestUrl,
  TFolder,
  type Editor,
  type TFile,
  type TAbstractFile,
} from "obsidian";
import { DeckExporter, type ExportFormat } from "./export/exporter";
import { VaultDeckSource } from "./deck/vault-source";
import { CardwrightSettingTab } from "./settings/settings-tab";
import { reconcileSystemEntries } from "./settings/system-registry";
import { DEFAULT_SETTINGS, type CardwrightSettings } from "./settings/types";
import { CardRenderer } from "./render/renderer";
import { VaultImageSource } from "./render/vault-images";
import { repositoryDownload } from "./systems/bundled-source";
import { BUNDLED_IDS, SystemLibrary } from "./systems/library";
import { TemplateEngine } from "./templates/engine";
import { cardBlockProcessor } from "./ui/card-block";
import { deckBlockProcessor } from "./ui/deck-block";
import { DECK_VIEW_TYPE, DeckView, openDeckView } from "./ui/deck-view";
import { notice, runExport } from "./ui/export-run";
import { buildDeckBlock } from "./ui/insert-deck";
import {
  buildCardBlock,
  insertAtCursor,
  writeSamplePictures,
  type InsertMode,
} from "./ui/insert-card";
import {
  createDeckNote,
  createSampleDeck,
  createSampleNote,
  replaceWithSample,
  type SampleContext,
} from "./ui/create-sample";
import { pickSystemAndCardType } from "./ui/pickers";
import { PropertyReferenceModal } from "./ui/property-reference";
import {
  resolveUiLanguage,
  setUiLanguage,
  t,
  uiLanguage,
  type StringKey,
} from "./ui/strings";

/** The icons of the plugin's menu entries: a card, and the deck view's own. */
const CARD_ICON = "file-plus";
const DECK_ICON = "gallery-horizontal-end";

/**
 * A menu entry's title, with the plugin's name in front: a native menu
 * (macOS) shows no icons, and a section only a separator, so the name is
 * what says whose entry it is.
 */
function menuTitle(key: StringKey): string {
  return `Cardwright: ${t(key)}`;
}

export default class CardwrightPlugin extends Plugin {
  override settings: CardwrightSettings = { ...DEFAULT_SETTINGS };
  systems!: SystemLibrary;
  /** One renderer for every surface — the preview, the deck view, the export. */
  renderer!: CardRenderer;
  exporter!: DeckExporter;

  override async onload(): Promise<void> {
    const installed = await this.loadSettings();

    this.systems = new SystemLibrary(
      this.app.vault.adapter,
      repositoryDownload(this.manifest.version, async (url) => {
        const response = await requestUrl({ url });
        return response.arrayBuffer;
      })
    );
    this.systems.setEntries(this.settings.systems);

    // A vault system's files change while Obsidian runs; a bundled one's never do.
    const changed = (file: TAbstractFile): void => {
      this.systems.invalidate(file.path);
    };
    this.registerEvent(this.app.vault.on("modify", changed));
    this.registerEvent(this.app.vault.on("create", changed));
    this.registerEvent(this.app.vault.on("delete", changed));
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        changed(file);
        this.systems.invalidate(oldPath);
      })
    );

    this.renderer = new CardRenderer(
      new TemplateEngine(),
      new VaultImageSource(this.app)
    );
    this.registerMarkdownCodeBlockProcessor(
      "cardwright",
      cardBlockProcessor({
        app: this.app,
        systems: this.systems,
        renderer: this.renderer,
        previewHeight: () => this.settings.previewHeight,
        paperBackground: () => this.settings.paperBackground,
        replaceWithSample: (file, start, end) =>
          replaceWithSample(this.sampleContext(), file, start, end),
      })
    );

    const source = new VaultDeckSource(this.app);
    this.exporter = new DeckExporter(
      this.app,
      this.systems,
      this.renderer,
      source,
      () => this.settings.paperBackground,
      () => this.settings.openIn,
      this.manifest.dir ?? ""
    );
    this.registerMarkdownCodeBlockProcessor(
      "cardwright-deck",
      deckBlockProcessor({
        app: this.app,
        systems: this.systems,
        source,
        exporter: this.exporter,
        openPreview: (file, built) =>
          openDeckView(this.app, file, this.settings.openIn, built),
        createSample: (folder, scope) =>
          createSampleNote(this.sampleContext(), { folder, scope }),
      })
    );
    this.registerView(DECK_VIEW_TYPE, (leaf) => new DeckView(leaf, this.exporter));
    this.addCommand({
      id: "export-deck-pdf",
      name: t("command.export-pdf"),
      checkCallback: (checking) => this.exportDeck("pdf", checking, Platform.isDesktop),
    });
    this.addCommand({
      id: "export-deck-html",
      name: t("command.export-html"),
      checkCallback: (checking) => this.exportDeck("html", checking, true),
    });

    this.addCommand({
      id: "preview-deck",
      name: t("command.preview-deck"),
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) void openDeckView(this.app, file, this.settings.openIn);
        return true;
      },
    });
    this.addCommand({
      id: "insert-empty-card",
      name: t("command.insert-empty"),
      editorCallback: (editor, view) =>
        void this.insertCard(editor, "empty", view.file?.path),
    });
    this.addCommand({
      id: "insert-sample-card",
      name: t("command.insert-sample"),
      editorCallback: (editor, view) =>
        void this.insertCard(editor, "sample", view.file?.path),
    });
    this.addCommand({
      id: "create-sample-note",
      name: t("command.create-sample"),
      callback: () => void this.createSample(),
    });
    this.addCommand({
      id: "create-sample-deck",
      name: t("command.create-sample-deck"),
      callback: () => void this.createSampleDeck(),
    });
    this.addCommand({
      id: "insert-deck-block",
      name: t("command.insert-deck"),
      editorCallback: (editor) => void this.insertDeck(editor),
    });
    this.addCommand({
      id: "property-reference",
      name: t("command.property-reference"),
      callback: () => void this.showReference(),
    });

    // The same actions where someone new to Obsidian right-clicks: in a
    // note, and on a folder. A section of their own keeps them together,
    // the plugin's name in each title says whose they are.
    this.registerEvent(
      this.app.workspace.on("editor-menu", (menu, editor, info) => {
        menu.addItem((item) => {
          item
            .setSection("cardwright")
            .setIcon(CARD_ICON)
            .setTitle(menuTitle("menu.insert-sample"))
            .onClick(() => void this.insertCard(editor, "sample", info.file?.path));
        });
        menu.addItem((item) => {
          item
            .setSection("cardwright")
            .setIcon(CARD_ICON)
            .setTitle(menuTitle("menu.insert-empty"))
            .onClick(() => void this.insertCard(editor, "empty", info.file?.path));
        });
        menu.addItem((item) => {
          item
            .setSection("cardwright")
            .setIcon(DECK_ICON)
            .setTitle(menuTitle("menu.insert-deck"))
            .onClick(() => void this.insertDeck(editor));
        });
      })
    );
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (!(file instanceof TFolder)) return;
        const folder = file.isRoot() ? "" : file.path;
        menu.addItem((item) => {
          item
            .setSection("cardwright")
            .setIcon(CARD_ICON)
            .setTitle(menuTitle("menu.new-sample"))
            .onClick(() => void createSampleNote(this.sampleContext(), { folder }));
        });
        menu.addItem((item) => {
          item
            .setSection("cardwright")
            .setIcon(CARD_ICON)
            .setTitle(menuTitle("menu.new-empty"))
            .onClick(
              () => void createSampleNote(this.sampleContext(), { folder, mode: "empty" })
            );
        });
        menu.addItem((item) => {
          item
            .setSection("cardwright")
            .setIcon(DECK_ICON)
            .setTitle(menuTitle("menu.new-deck"))
            .onClick(() => void createDeckNote(this.sampleContext(), source, folder));
        });
      })
    );

    this.addSettingTab(new CardwrightSettingTab(this.app, this));

    if (!installed) this.app.workspace.onLayoutReady(() => void this.welcome());
  }

  /** Create a sample card note and open it — the command, the settings, the welcome. */
  createSample(): Promise<TFile | undefined> {
    return createSampleNote(this.sampleContext());
  }

  /** Create a sample deck and open its deck note — the command and the settings. */
  createSampleDeck(): Promise<TFile | undefined> {
    return createSampleDeck(this.sampleContext());
  }

  private sampleContext(): SampleContext {
    return {
      app: this.app,
      systems: this.systems,
      entries: () => this.settings.systems,
    };
  }

  /**
   * The one notice after a fresh install, offering a sample card — the
   * commands are in the palette, where someone new to Obsidian does not
   * look yet. Saving the settings at once writes the plugin's data file,
   * so the notice never comes back.
   */
  private async welcome(): Promise<void> {
    const message = createFragment((fragment) => {
      fragment.createDiv({ text: `Cardwright: ${t("welcome.message")}` });
      const button = fragment.createEl("button", {
        cls: "mod-cta cs-welcome-button",
        text: t("sample.create"),
      });
      button.addEventListener("click", () => {
        shown.hide();
        void this.createSample();
      });
    });
    const shown = new Notice(message, 0);
    await this.saveSettings();
  }

  private async insertCard(
    editor: Editor,
    mode: InsertMode,
    notePath: string | undefined
  ): Promise<void> {
    const picked = await pickSystemAndCardType(
      this.app,
      this.systems,
      this.settings.systems
    );
    if (!picked) return;
    const block = buildCardBlock(picked.system, picked.cardType, uiLanguage(), mode);
    insertAtCursor(editor, block);
    if (mode === "sample" && notePath !== undefined) {
      const { unavailable } = await writeSamplePictures(
        this.app,
        picked.system,
        block,
        notePath
      );
      if (unavailable.length > 0) {
        notice(
          t("insert.pictures-unavailable", { names: unavailable.join(", ") }),
          10000
        );
      }
    }
  }

  private async showReference(): Promise<void> {
    // Captured before the pickers open: they take the focus with them.
    const target = this.app.workspace.getActiveViewOfType(MarkdownView);
    const picked = await pickSystemAndCardType(
      this.app,
      this.systems,
      this.settings.systems
    );
    if (!picked) return;
    new PropertyReferenceModal(
      this.app,
      picked.system,
      picked.cardType,
      uiLanguage(),
      target
    ).open();
  }

  /** The active note is the deck; the command is offered when there is one and the platform can. */
  private exportDeck(
    format: ExportFormat,
    checking: boolean,
    available: boolean
  ): boolean {
    const file = this.app.workspace.getActiveFile();
    if (!available || !file || file.extension !== "md") return false;
    if (!checking) {
      const progress = notice(t("progress.reading"), 0);
      void runExport(this.exporter, file, format, (message) =>
        progress.setMessage(`Cardwright: ${message}`)
      ).finally(() => progress.hide());
    }
    return true;
  }

  private async insertDeck(editor: Editor): Promise<void> {
    const picked = await pickSystemAndCardType(
      this.app,
      this.systems,
      this.settings.systems
    );
    if (!picked) return;
    insertAtCursor(
      editor,
      buildDeckBlock(picked.system.id, [picked.cardType.declaration.id], uiLanguage())
    );
  }

  /** Read the settings; true when the plugin had saved some before — false on a fresh install. */
  async loadSettings(): Promise<boolean> {
    const data = (await this.loadData()) as Partial<CardwrightSettings> | null;
    const saved: CardwrightSettings = { ...DEFAULT_SETTINGS, ...data };
    saved.systems = reconcileSystemEntries(saved.systems, BUNDLED_IDS);
    this.settings = saved;
    setUiLanguage(resolveUiLanguage(saved.language, getLanguage()));
    return data !== null && data !== undefined;
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.systems.setEntries(this.settings.systems);
    setUiLanguage(resolveUiLanguage(this.settings.language, getLanguage()));
  }
}
