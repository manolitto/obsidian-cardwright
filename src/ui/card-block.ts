import {
  debounce,
  MarkdownRenderChild,
  setIcon,
  TFile,
  type App,
  type MarkdownPostProcessorContext,
} from "obsidian";
import type { PaperBackground } from "../definitions/deck-settings";
import { collectDiagnostics } from "../definitions/diagnostics";
import { layoutCard } from "../layout/engine";
import { CARD_PRESETS, DEFAULT_CARD_PRESET, type CardSize } from "../model/card-size";
import { noteSystemId } from "../render/card";
import { cardBlocks, parseNote, type CardBlock } from "../render/note";
import type { CardRenderer, RenderedCard } from "../render/renderer";
import type { LoadedSystem } from "../systems/loader";
import { mountPreview, previewFaces } from "./preview-mount";
import { t, uiLanguage } from "./strings";

/*
 * The `cardwright` block in reading view and live preview: the note's
 * cards, one shown at a time, laid out and mounted at the display height.
 *
 * The block is the note's declaration, but the card is the whole note —
 * frontmatter, sections, a table — so the processor reads the note back
 * from the vault and renders it whole. A note that yields several cards (a
 * table's rows, a roll range) gets a stepping bar; its buttons — first,
 * previous, next, last — lay the chosen card out on demand, since
 * rendering N cards is templates and fast and layout is per card and the
 * slow part.
 *
 * A note is one card and holds one block. Every block would read the same
 * note-wide values — frontmatter, sections, statblock, table — so a second
 * block has nothing of its own to show: it says so instead of repeating
 * the first block's cards. Several cards from one note are a table's rows
 * or a roll range; several card types from one subject are several notes
 * a deck gathers.
 *
 * The preview follows its note: an edit to the frontmatter or a section
 * changes the card without touching the block, so the child listens for
 * the file's metadata change and re-renders into the same element. A
 * result that arrives after the child unloaded, or after a newer render
 * started, is dropped before it touches the DOM.
 *
 * A re-render keeps the card it replaces on the screen until the new one
 * is laid out, then swaps the two in one synchronous step. The editor
 * re-renders on every keystroke that reaches the note's metadata; a block
 * that collapsed to a one-line placeholder in between would change its
 * height twice per edit and move the text below it under the reader's
 * cursor. Only a block with nothing to show yet shows the placeholder.
 */

/** What the processor needs from the plugin. */
export interface CardBlockContext {
  app: App;
  systems: { get(id: string): Promise<LoadedSystem> };
  renderer: CardRenderer;
  /** The reader's preview height — the layer under a note's `display-height`. */
  previewHeight(): number;
  /** The reader's paper background; a note has no say in it. */
  paperBackground(): PaperBackground;
  /** Pick a system and card type and put its sample in place of lines `start`–`end`. */
  replaceWithSample(file: TFile, start: number, end: number): Promise<void>;
}

/** The processor `registerMarkdownCodeBlockProcessor("cardwright", …)` takes. */
export function cardBlockProcessor(context: CardBlockContext) {
  return (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): void => {
    const section = () => ctx.getSectionInfo(el);
    const block = {
      source,
      line: () => section()?.lineStart,
      lines: () => {
        const info = section();
        return info ? { start: info.lineStart, end: info.lineEnd } : undefined;
      },
    };
    ctx.addChild(new CardPreview(el, ctx.sourcePath, block, context));
  };
}

/**
 * The block a processor was handed: its YAML, the line of its opening
 * fence, and the lines from there to its closing one — asked for late,
 * since the element is placed in the note only after the processor
 * returns, and not every view can say where it stands.
 */
interface OwnBlock {
  source: string;
  line(): number | undefined;
  lines(): { start: number; end: number } | undefined;
}

/**
 * Whether `own` is the note's first block. By its line when the view knows
 * it; else by its text, which cannot tell two identical blocks apart, so
 * there both show the card.
 */
function isFirstBlock(blocks: readonly CardBlock[], own: OwnBlock): boolean {
  const first = blocks[0];
  if (!first || blocks.length === 1) return true;
  const line = own.line();
  if (line !== undefined) return line === first.line;
  return first.source.trimEnd() === own.source.trimEnd();
}

class CardPreview extends MarkdownRenderChild {
  private cards: RenderedCard[] = [];
  private system?: LoadedSystem;
  /** What rendering the note reported; shown under every card it yields. */
  private noteMessages: readonly string[] = [];
  private index = 0;
  /** Bumped per render; a result from an older generation is dropped. */
  private generation = 0;
  private active = false;

  constructor(
    el: HTMLElement,
    private readonly path: string,
    private readonly block: OwnBlock,
    private readonly context: CardBlockContext
  ) {
    super(el);
  }

  override onload(): void {
    this.active = true;
    const rerender = debounce(() => void this.render(), 300, true);
    this.registerEvent(
      this.context.app.metadataCache.on("changed", (file) => {
        if (file.path === this.path) rerender();
      })
    );
    void this.render();
  }

  override onunload(): void {
    this.active = false;
  }

  /** The note, read and rendered whole; then the card at `index` shown. */
  private async render(): Promise<void> {
    const generation = ++this.generation;
    const diagnostics = collectDiagnostics();
    this.containerEl.addClass("cs-card-block");
    this.busy();
    // A card note whose block names no system: offered a sample in its place.
    let noSystem: TFile | undefined;

    try {
      const file = this.context.app.vault.getAbstractFileByPath(this.path);
      if (!(file instanceof TFile)) throw new Error(`${this.path}: not a file`);
      const text = await this.context.app.vault.cachedRead(file);
      if (!isFirstBlock(cardBlocks(text), this.block)) {
        if (this.stale(generation)) return;
        this.containerEl.empty();
        this.containerEl.removeClass("cs-card-busy");
        this.containerEl.createDiv({
          cls: "cs-card-empty",
          text: t("preview.second-block"),
        });
        return;
      }
      const note = parseNote(text, this.path, diagnostics);
      const systemId = note && noteSystemId(note, diagnostics);
      noSystem = note !== undefined && !systemId ? file : undefined;
      if (!note || !systemId) {
        this.cards = [];
      } else {
        this.system = await this.context.systems.get(systemId);
        this.cards = await this.context.renderer.render(note, this.system, diagnostics);
      }
    } catch (error) {
      diagnostics.warn(error instanceof Error ? error.message : String(error));
      this.cards = [];
    }
    if (this.stale(generation)) return;
    this.noteMessages = diagnostics.messages;

    if (this.cards.length === 0) {
      this.containerEl.empty();
      this.containerEl.removeClass("cs-card-busy");
      this.containerEl.createDiv({ cls: "cs-card-empty", text: t("preview.no-card") });
      if (noSystem) this.sampleButton(noSystem);
      this.showDiagnostics([]);
      return;
    }
    this.index = Math.min(this.index, this.cards.length - 1);
    await this.show(generation);
  }

  /** Lay the card at `index` out and mount it; the stepping bar when there are several. */
  private async show(generation: number): Promise<void> {
    const card = this.cards[this.index];
    const system = this.system;
    if (!card || !system) return;

    const diagnostics = collectDiagnostics();
    const doc = this.containerEl.ownerDocument;
    const laidOut = await layoutCard(card, system, doc, diagnostics);
    const stylesheet = await system.stylesheet(card.cardTypeId);
    if (this.stale(generation)) return;

    const cardSize = card.settings.cardSize ?? CARD_PRESETS[DEFAULT_CARD_PRESET];
    this.containerEl.empty();
    this.containerEl.removeClass("cs-card-busy");
    if (this.cards.length > 1) this.steppingBar();
    mountPreview(
      this.containerEl,
      system.id,
      stylesheet,
      previewFaces(laidOut, card.settings.side),
      cardSize,
      card.settings.displayHeight ?? this.context.previewHeight(),
      this.context.paperBackground()
    );
    this.printedSize(cardSize);
    if (laidOut.clipped) diagnostics.warn(t("preview.clipped"));
    this.showDiagnostics(diagnostics.messages);
  }

  /**
   * Work has started: a block with nothing to show yet says so; one
   * showing a card keeps it, dimmed, until the next one replaces it.
   */
  private busy(): void {
    if (this.containerEl.hasChildNodes()) {
      this.containerEl.addClass("cs-card-busy");
    } else {
      this.containerEl.createDiv({
        cls: "cs-card-placeholder",
        text: t("preview.laying-out"),
      });
    }
  }

  private steppingBar(): void {
    const bar = this.containerEl.createDiv({ cls: "cs-card-stepping" });
    const last = this.cards.length - 1;
    const button = (label: string, icon: string, target: number): void => {
      const el = bar.createEl("button", {
        cls: "clickable-icon",
        attr: { "aria-label": label },
      });
      setIcon(el, icon);
      el.disabled = target === this.index || target < 0 || target > last;
      el.addEventListener("click", () => {
        this.index = target;
        // A step is a new render of the same cards; the note is not re-read.
        this.busy();
        void this.show(++this.generation);
      });
    };
    button(t("preview.first"), "chevrons-left", 0);
    button(t("preview.previous"), "chevron-left", this.index - 1);
    bar.createSpan({
      text: t("preview.step", { index: this.index + 1, count: this.cards.length }),
    });
    button(t("preview.next"), "chevron-right", this.index + 1);
    button(t("preview.last"), "chevrons-right", last);
  }

  /**
   * A block that names no system — typed from the documentation, or left
   * empty — offers to become a sample card where it stands: the pickers,
   * then the sample block in its place. Only where the view can say which
   * lines the block takes.
   */
  private sampleButton(file: TFile): void {
    const lines = this.block.lines();
    if (!lines) return;
    const button = this.containerEl.createEl("button", {
      cls: "mod-cta cs-card-sample",
      text: t("preview.insert-sample"),
    });
    button.addEventListener("click", () => {
      void this.context.replaceWithSample(file, lines.start, lines.end);
    });
  }

  /**
   * The printed size under the faces, in millimetres — the preview is
   * scaled to a display height, so the faces alone do not say whether
   * this is a poker card or a tarot card.
   */
  private printedSize(size: CardSize): void {
    const mm = (value: number) => value.toLocaleString(uiLanguage());
    this.containerEl.createDiv({
      cls: "cs-card-size",
      text: t("preview.size", { width: mm(size.width), height: mm(size.height) }),
    });
  }

  /**
   * The note's own problems under the card — what its render reported, then
   * what laying this card out did: where an author looking at the card is
   * looking. The console is for decks.
   */
  private showDiagnostics(layoutMessages: readonly string[]): void {
    const messages = [...this.noteMessages, ...layoutMessages];
    if (messages.length === 0) return;
    const list = this.containerEl.createEl("ul", { cls: "cs-card-diagnostics" });
    for (const message of messages) list.createEl("li", { text: message });
  }

  /** True once this render is not the latest, or the child is gone. */
  private stale(generation: number): boolean {
    return !this.active || generation !== this.generation;
  }
}
