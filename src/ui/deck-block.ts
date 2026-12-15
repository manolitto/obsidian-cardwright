import { Platform, TFile, type App, type MarkdownPostProcessorContext } from "obsidian";
import { parseDeckBlock, type NamedNote } from "../deck/block";
import { pickCards, selectNotes, statblockCardTypeProblem } from "../deck/select";
import { listDeckNotes, type DeckCandidate, type DeckSource } from "../deck/source";
import { cardSettingEntries, type CardSettings } from "../definitions/card-settings";
import { deckSettingEntries } from "../definitions/deck-settings";
import {
  collectDiagnostics,
  IGNORE_DIAGNOSTICS,
  type Diagnostics,
} from "../definitions/diagnostics";
import type { BuiltDeck, DeckExporter, ExportFormat } from "../export/exporter";
import type { PaperSize } from "../model/paper-size";
import { noteCardTypeId, resolveCards } from "../render/card";
import type { LoadedSystem } from "../systems/loader";
import { notice, runExport } from "./export-run";
import type { PickerScope } from "./pickers";
import { settingText } from "./setting-text";
import { t, type StringKey } from "./strings";

/*
 * The `cardwright-deck` block in reading view and live preview: a summary
 * of what the deck will print, and the buttons that print it.
 *
 * The summary is what parsing and filtering yield — the system, the card
 * types, the folders (and whether their subfolders count) and the notes
 * named, the tag and language filters, the notes the selection keeps by
 * card type, the paper, the card size and where the exports go — which is
 * cheap enough to run on every render of the block. Every other setting
 * the block states is listed under its own key, in the block's words, so
 * nothing the block says changes the print unseen. The number of cards is known only after rendering (rows, roll
 * ranges, copies) and is what the export's notice says. Whatever the block
 * gets wrong is listed inline, in the parser's own words. The YAML itself
 * is edited in the editor, as cards are; *Insert deck block at cursor*
 * writes it documented.
 *
 * A button that starts an export is disabled while it runs and shows the
 * progress in its own label.
 */

export interface DeckBlockContext {
  app: App;
  systems: { get(id: string): Promise<LoadedSystem> };
  source: DeckSource;
  exporter: DeckExporter;
  openPreview(file: TFile, built: BuiltDeck): Promise<void>;
  /** Create a sample card note in `folder`, picked within `scope`, and open it. */
  createSample(folder: string, scope: PickerScope): Promise<unknown>;
}

export function deckBlockProcessor(context: DeckBlockContext) {
  return async (
    source: string,
    el: HTMLElement,
    ctx: MarkdownPostProcessorContext
  ): Promise<void> => {
    el.addClass("cs-deck-block");
    const file = context.app.vault.getAbstractFileByPath(ctx.sourcePath);
    const diagnostics = collectDiagnostics();
    // The parser reads a note; the block is handed over as one.
    const block = parseDeckBlock(
      `\`\`\`cardwright-deck\n${source}\n\`\`\``,
      ctx.sourcePath,
      diagnostics
    );

    const rows = el.createEl("dl", { cls: "cs-deck-summary" });
    const row = (label: StringKey, value: string): HTMLElement => {
      rows.createEl("dt", { text: t(label) });
      return rows.createEl("dd", { text: value });
    };

    if (block) {
      const { selection, settings, deckLayer, cardLayer } = block;
      let system: LoadedSystem | undefined;
      try {
        system = await context.systems.get(selection.systemId);
      } catch (error) {
        diagnostics.warn(error instanceof Error ? error.message : String(error));
      }
      row("deck.system", system?.declaration.name ?? selection.systemId);
      row(
        "deck.card-types",
        selection.cardTypeIds.length > 0
          ? selection.cardTypeIds.join(", ")
          : t("deck.all-card-types")
      );
      if (selection.folders.length > 0) {
        row(
          selection.folders.length > 1 ? "deck.folders" : "deck.folder",
          `${selection.folders
            .map((folder) => folder || t("deck.root-folder"))
            .join(", ")} (${t(
            settings.folderRecursive ? "deck.subfolders" : "deck.no-subfolders"
          )})`
        );
      }
      if (selection.notes.length > 0)
        row("deck.named-notes", selection.notes.map(entryText).join(", "));
      if (selection.statblocks) row("deck.statblocks", selection.statblocks);
      const tagRows = [
        ["deck.include-tags-all", selection.includeTagsAll],
        ["deck.include-tags-any", selection.includeTagsAny],
        ["deck.exclude-tags-any", selection.excludeTagsAny],
        ["deck.exclude-tags-all", selection.excludeTagsAll],
      ] as const;
      for (const [label, tags] of tagRows) {
        if (tags.length > 0) row(label, tags.map((tag) => `#${tag}`).join(", "));
      }
      if (selection.languages.length > 0) {
        row("deck.languages", selection.languages.join(", "));
      }
      const notes = row("deck.notes", "…");
      row("deck.paper", paperText(settings.paperSize));
      const sizes = new Set<string>();
      const cardTypes =
        selection.cardTypeIds.length > 0
          ? selection.cardTypeIds
          : Object.keys(system?.cardTypes ?? {});
      for (const id of cardTypes) {
        const size = cardLayer.cardSize ?? system?.cardTypes[id]?.cardSettings.cardSize;
        if (size) sizes.add(`${size.width} × ${size.height} mm`);
      }
      row("deck.card-size", [...sizes].join(", "));
      if (cardLayer.side) row("deck.sides", t(`deck.sides.${cardLayer.side}`));
      if (cardLayer.fold) row("deck.fold", cardLayer.fold);
      if (cardLayer.hinge) row("deck.hinge", settingText("hinge", cardLayer.hinge));
      for (const [key, value] of [
        ...deckSettingEntries(deckLayer),
        ...cardSettingEntries(cardLayer),
      ]) {
        if (SHOWN_ABOVE.has(key)) continue;
        rows.createEl("dt", { text: key, cls: "cs-deck-key" });
        rows.createEl("dd", { text: settingText(key, value) });
      }
      const stem = block.outputPath.html.replace(/\.html$/, "");
      row("deck.output", Platform.isDesktop ? `${stem} (.pdf, .html)` : `${stem}.html`);

      const problem = system && statblockCardTypeProblem(selection, system);
      if (problem) {
        diagnostics.warn(problem);
        notes.setText("—");
      } else if (system) {
        const listed = await listDeckNotes(
          context.source,
          selection,
          ctx.sourcePath,
          settings.folderRecursive ?? false,
          diagnostics
        );
        const selected = selectNotes(listed, selection, system, diagnostics);
        const { kept, partial } = pickedNotes(
          selected,
          system,
          cardLayer,
          ctx.sourcePath,
          diagnostics
        );
        notes.setText(
          [
            breakdown(
              kept
                .filter(({ statblock }) => !statblock)
                .map(({ note }) => noteCardTypeId(note, system) ?? "?"),
              kept.filter(({ statblock }) => statblock).length
            ),
            ...partial.map(({ name, count, total }) =>
              t("deck.cards-of", { note: name, count, total })
            ),
          ].join(" · ")
        );
        const folder = selection.folders[0];
        if (kept.length === 0 && folder !== undefined) {
          // A deck with nothing to print yet offers its first card: of its
          // system and card types, in the first folder it reads.
          const create = notes.createEl("button", {
            cls: "cs-deck-sample",
            text: t("deck.create-sample"),
          });
          create.addEventListener("click", () => {
            void context.createSample(folder, {
              systemId: selection.systemId,
              cardTypeIds: selection.cardTypeIds,
            });
          });
        }
      } else {
        notes.setText("—");
      }
    }

    if (diagnostics.messages.length > 0) {
      const list = el.createEl("ul", { cls: "cs-deck-diagnostics" });
      for (const message of diagnostics.messages) list.createEl("li", { text: message });
    }

    if (block && file instanceof TFile) {
      const buttons = el.createDiv({ cls: "cs-deck-buttons" });
      const preview = buttons.createEl("button", { text: t("deck.preview") });
      preview.addEventListener("click", () => {
        // The block builds the deck and counts the cards in the button, as
        // the export buttons do, and hands the view the result — so the
        // button that was pressed is where the work is seen.
        preview.disabled = true;
        preview.setText(t("progress.starting"));
        void context.exporter
          .build(file, (message) => preview.setText(message))
          .then((built) => context.openPreview(file, built))
          .catch((error: unknown) =>
            notice(error instanceof Error ? error.message : String(error), 12000)
          )
          .finally(() => {
            preview.disabled = false;
            preview.setText(t("deck.preview"));
          });
      });
      if (Platform.isDesktop)
        exportButton(buttons, "deck.export-pdf", "pdf", file, context);
      exportButton(buttons, "deck.export-html", "html", file, context);
    }
  };
}

/** The settings with a row of their own above; the rest are listed by key. */
const SHOWN_ABOVE = new Set([
  "paper-size",
  "folder-recursive",
  "card-size",
  "side",
  "fold",
  "hinge",
]);

/** A `notes:` entry as the block wrote it: `Wolf`, `Fischfang#Nebelbarsch`. */
function entryText({ target, card }: NamedNote): string {
  return card === undefined ? target : `${target}#${card}`;
}

/**
 * The selected notes as the deck will print them, for the summary: a note
 * reached only through `#name` entries whose names match none of its cards
 * left out, and for each such note how many of its cards are picked. The
 * notes `#name` entries touch are resolved — not rendered — to learn their
 * cards' names; what goes wrong resolving them is the card preview's to
 * say, what the names miss is the deck's.
 */
function pickedNotes(
  selected: readonly DeckCandidate[],
  system: LoadedSystem,
  cardLayer: CardSettings,
  deckPath: string,
  diagnostics: Diagnostics
): {
  kept: DeckCandidate[];
  partial: { name: string; count: number; total: number }[];
} {
  const named = selected
    .filter(({ cards }) => cards)
    .map((candidate) => ({
      candidate,
      cards: resolveCards(candidate.note, system, IGNORE_DIAGNOSTICS, cardLayer),
    }));
  const picked = new Set(pickCards(named, deckPath, diagnostics).map(({ card }) => card));
  const empty = new Set<DeckCandidate>();
  const byPath = new Map<string, { name: string; count: number; total: number }>();
  for (const { candidate, cards } of named) {
    const count = cards.filter((card) => picked.has(card)).length;
    if (!candidate.partial) continue;
    if (count === 0) empty.add(candidate);
    const path = candidate.note.path;
    const entry = byPath.get(path) ?? {
      name: path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, ""),
      count: 0,
      total: 0,
    };
    entry.count += count;
    entry.total += cards.length;
    byPath.set(path, entry);
  }
  return {
    kept: selected.filter((candidate) => !empty.has(candidate)),
    partial: [...byPath.values()],
  };
}

/** "24 notes — 20 gear, 4 npc", "+ 6 statblocks" for the cards read from statblocks, or that none matches. */
function breakdown(cardTypes: readonly string[], statblocks: number): string {
  const parts: string[] = [];
  if (cardTypes.length > 0) {
    const counts = new Map<string, number>();
    for (const id of cardTypes) counts.set(id, (counts.get(id) ?? 0) + 1);
    const byType = [...counts].map(([id, count]) => `${count} ${id}`);
    parts.push(`${counted("deck.notes.count", cardTypes.length)} — ${byType.join(", ")}`);
  }
  if (statblocks > 0) parts.push(counted("deck.statblocks.count", statblocks));
  return parts.length > 0 ? parts.join(" + ") : t("deck.notes.none");
}

/** A count in words, its `-one` form for exactly one. */
function counted(
  key: "deck.notes.count" | "deck.statblocks.count",
  count: number
): string {
  return count === 1 ? t(`${key}-one`) : t(key, { count });
}

/** "210 × 297 mm, portrait" — as the deck chain resolved it. */
function paperText(paper: PaperSize | undefined): string {
  if (!paper) return "—";
  return `${paper.width} × ${paper.height} mm, ${paper.orientation}`;
}

function exportButton(
  parent: HTMLElement,
  label: StringKey,
  format: ExportFormat,
  file: TFile,
  context: DeckBlockContext
): void {
  const button = parent.createEl("button", {
    text: t(label),
    cls: format === "pdf" ? "mod-cta" : "",
  });
  button.addEventListener("click", () => {
    button.disabled = true;
    button.setText(t("progress.starting"));
    void runExport(context.exporter, file, format, (message) =>
      button.setText(message)
    ).then(() => {
      button.disabled = false;
      button.setText(t(label));
    });
  });
}
