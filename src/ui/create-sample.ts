import { MarkdownView, TFolder, type App, type TFile } from "obsidian";
import type { DeckSource } from "../deck/source";
import { IGNORE_DIAGNOSTICS } from "../definitions/diagnostics";
import { noteCardTypeId, noteSystemId } from "../render/card";
import { parseNote } from "../render/note";
import type { SystemEntry } from "../settings/types";
import type { LoadedSystem } from "../systems/loader";
import { notice } from "./export-run";
import { buildDeckBlock, deckCardTypes, soleSystem } from "./insert-deck";
import {
  availableNotePath,
  availablePath,
  buildCardBlock,
  buildStatblockNote,
  sampleLanguage,
  replaceLines,
  type InsertMode,
  sampleNoteName,
  writeSamplePictures,
} from "./insert-card";
import {
  pickSystem,
  pickSystemAndCardType,
  type PickedCardType,
  type PickerLibrary,
  type PickerScope,
} from "./pickers";
import { t, uiLanguage } from "./strings";

/*
 * A sample card for someone who has none yet, reached without the command
 * palette: from the settings page, the notice after a fresh install, a
 * card block that names no system, a deck that matches no note, and a
 * folder's context menu — which also offers a deck note for the folder.
 *
 * Two shapes. A note of its own — created, filled with the sample block
 * and its pictures, and opened in a new tab, so the card shows at once and
 * nothing the reader has open is replaced. Or in place of a block that
 * names no system, so a block typed from the documentation becomes a
 * working card where it stands.
 */

/** What the sample actions need from the plugin. */
export interface SampleContext {
  app: App;
  systems: PickerLibrary;
  entries(): readonly SystemEntry[];
}

/**
 * Pick a system and card type, create a card note for it in `folder` —
 * else where Obsidian puts a new note — and open it: the sample, or with
 * `mode: "empty"` the empty block. Returns the note, or nothing when the
 * pickers were dismissed.
 */
export function createSampleNote(
  context: SampleContext,
  options: CardNoteOptions = {}
): Promise<TFile | undefined> {
  return reported(() => createNote(context, options));
}

interface CardNoteOptions {
  folder?: string;
  scope?: PickerScope;
  mode?: InsertMode;
}

async function createNote(
  context: SampleContext,
  options: CardNoteOptions
): Promise<TFile | undefined> {
  const { app } = context;
  const picked = await pick(context, options.scope);
  if (!picked) return undefined;
  const folder = options.folder ?? newNoteFolder(app);
  await ensureFolder(app, folder);
  const { file, unavailable } = await writeSampleNote(
    context,
    picked,
    folder,
    options.mode
  );
  reportUnavailable(unavailable);
  await openCreated(app, file);
  return file;
}

/**
 * Pick a system and create a sample deck for it where Obsidian puts a new
 * note: a folder `<system> – sample deck` with one sample card note per
 * card type and a deck note beside them, which opens — so *Export PDF* is
 * one click away. A system whose card type declares a `sample-statblock`
 * also gets that note, kept for Fantasy Statblocks, and the deck its
 * `fantasy-statblocks:` key. Returns the deck note, or nothing when
 * dismissed.
 */
export function createSampleDeck(context: SampleContext): Promise<TFile | undefined> {
  return reported(async () => {
    const { app } = context;
    const system = await pickSystem(app, context.systems, context.entries());
    if (!system) return undefined;
    const name = system.declaration.name;
    const exists = (path: string) => app.vault.getAbstractFileByPath(path) !== null;

    const parent = newNoteFolder(app);
    await ensureFolder(app, parent);
    const folder = availablePath(
      parent,
      sampleNoteName(t("sample.deck-folder", { system: name })),
      "",
      exists
    );
    // Card notes and pictures take a moment, a download more.
    const progress = notice(t("sample.deck-progress", { system: name }), 0);
    try {
      await app.vault.createFolder(folder);
      const unavailable: string[] = [];
      const cardTypes = Object.values(system.cardTypes);
      for (const cardType of cardTypes) {
        const written = await writeSampleNote(context, { system, cardType }, folder);
        unavailable.push(...written.unavailable);
      }
      reportUnavailable([...new Set(unavailable)]);
      const statblock = await writeStatblockNote(context, system, folder);

      const block = buildDeckBlock(
        system.id,
        cardTypes.map((cardType) => cardType.declaration.id),
        uiLanguage(),
        statblock
          ? // The statblock note has no block to say its language; the deck
            // says it, so its labels print in the language of its text.
            { "fantasy-statblocks": statblock.cardType, language: statblock.language }
          : {}
      );
      const path = availableNotePath(
        folder,
        sampleNoteName(t("deck.note-name", { folder: name })),
        exists
      );
      const file = await app.vault.create(path, noteText(block));
      await openCreated(app, file);
      return file;
    } finally {
      progress.hide();
    }
  });
}

/**
 * Write the note for a card type in `folder`: its block (the sample
 * unless `mode` says otherwise), under a free name, and the pictures it
 * links. Not opened; the pictures out of reach are returned for the
 * caller to report once.
 */
async function writeSampleNote(
  context: SampleContext,
  picked: PickedCardType,
  folder: string,
  mode: InsertMode = "sample"
): Promise<{ file: TFile; unavailable: string[] }> {
  const { app } = context;
  const { system, cardType } = picked;
  const block = buildCardBlock(system, cardType, uiLanguage(), mode);
  const path = availableNotePath(
    folder,
    sampleNoteName(
      system.declaration.name,
      Object.keys(system.cardTypes).length > 1 ? cardType.declaration.id : undefined
    ),
    (candidate) => app.vault.getAbstractFileByPath(candidate) !== null
  );
  const file = await app.vault.create(path, noteText(block));
  const { unavailable } = await writeSamplePictures(app, system, block, file.path);
  return { file, unavailable };
}

/**
 * Write the note of the first card type that declares a
 * `sample-statblock`, named after its creature, and return that card
 * type's id and the language its text is in — or nothing when no card
 * type declares one.
 */
async function writeStatblockNote(
  context: SampleContext,
  system: LoadedSystem,
  folder: string
): Promise<{ cardType: string; language: string } | undefined> {
  const { app } = context;
  for (const cardType of Object.values(system.cardTypes)) {
    const samples = cardType.declaration.sampleStatblock;
    const language = sampleLanguage(system, samples, uiLanguage());
    const yaml = language === undefined ? undefined : samples?.[language];
    if (language === undefined || !yaml) continue;
    const name = /^name:\s*(.+)$/m.exec(yaml)?.[1]?.trim() ?? cardType.declaration.id;
    const path = availableNotePath(
      folder,
      sampleNoteName(name),
      (candidate) => app.vault.getAbstractFileByPath(candidate) !== null
    );
    await app.vault.create(path, buildStatblockNote(yaml));
    return { cardType: cardType.declaration.id, language };
  }
  return undefined;
}

/** Where Obsidian puts a new note, seen from the note open now. */
function newNoteFolder(app: App): string {
  return app.fileManager.getNewFileParent(app.workspace.getActiveFile()?.path ?? "").path;
}

/**
 * Create a deck note for `folder` (`""` is the vault's root) and open it.
 * Its system is the one the folder's card notes agree on, else picked;
 * its card types those of that system the notes use, else all of them.
 * The block names no `folder:` — a deck reads its own folder by default.
 */
export function createDeckNote(
  context: SampleContext,
  source: DeckSource,
  folder: string
): Promise<TFile | undefined> {
  return reported(async () => {
    const { app } = context;
    const notes = (await source.listNotes(folder, true)).flatMap(
      ({ path, text }) => parseNote(text, path, IGNORE_DIAGNOSTICS) ?? []
    );
    const ids = notes.map((note) => noteSystemId(note, IGNORE_DIAGNOSTICS));
    const sole = soleSystem(ids);
    const active = context.entries().some((entry) => entry.active && entry.id === sole);
    const system = await pickSystem(
      app,
      context.systems,
      context.entries(),
      active ? sole : undefined
    );
    if (!system) return undefined;

    const used = notes
      .filter((_, i) => ids[i] === system.id)
      .map((note) => noteCardTypeId(note, system));
    const block = buildDeckBlock(
      system.id,
      deckCardTypes(Object.keys(system.cardTypes), used),
      uiLanguage()
    );
    const name =
      folder === "" ? app.vault.getName() : folder.slice(folder.lastIndexOf("/") + 1);
    const path = availableNotePath(
      folder,
      sampleNoteName(t("deck.note-name", { folder: name })),
      (candidate) => app.vault.getAbstractFileByPath(candidate) !== null
    );
    const file = await app.vault.create(path, noteText(block));
    await openCreated(app, file);
    return file;
  });
}

/**
 * A new note's text: an empty first line, then the block. The cursor
 * stands on that line when the note opens, before the block rather than
 * in it, so live preview shows the card or the deck, not its source.
 */
function noteText(block: string): string {
  return `\n${block}`;
}

/**
 * Open a note just created in a new tab, so nothing the reader has open
 * is replaced, with the cursor on its empty first line (`noteText`).
 */
async function openCreated(app: App, file: TFile): Promise<void> {
  const leaf = app.workspace.getLeaf("tab");
  await leaf.openFile(file, { active: true });
  if (leaf.view instanceof MarkdownView) {
    leaf.view.editor.setCursor({ line: 0, ch: 0 });
  }
  // Said as well, for where the note opens behind something — the
  // settings on a phone.
  notice(t("sample.created", { path: file.path }));
}

/**
 * Pick a system and card type, and put its sample block in place of the
 * note's lines `start` to `end` — a block that names no system.
 */
export async function replaceWithSample(
  context: SampleContext,
  file: TFile,
  start: number,
  end: number
): Promise<void> {
  await reported(async () => {
    const picked = await pick(context);
    if (!picked) return;
    const block = buildCardBlock(picked.system, picked.cardType, uiLanguage(), "sample");
    await context.app.vault.process(file, (text) =>
      replaceLines(text, start, end, block)
    );
    await writePictures(context, picked, block, file.path);
  });
}

/** Run a sample action started from a button; what it throws becomes a notice. */
async function reported<T>(action: () => Promise<T>): Promise<T | undefined> {
  try {
    return await action();
  } catch (error) {
    notice(error instanceof Error ? error.message : String(error), 12000);
    return undefined;
  }
}

function pick(
  context: SampleContext,
  scope?: PickerScope
): Promise<PickedCardType | undefined> {
  return pickSystemAndCardType(context.app, context.systems, context.entries(), scope);
}

/** The sample's pictures beside the note; one out of reach is named, never fatal. */
async function writePictures(
  context: SampleContext,
  picked: PickedCardType,
  block: string,
  notePath: string
): Promise<void> {
  const { unavailable } = await writeSamplePictures(
    context.app,
    picked.system,
    block,
    notePath
  );
  reportUnavailable(unavailable);
}

/** The sample pictures that could not be downloaded, named once. */
function reportUnavailable(unavailable: readonly string[]): void {
  if (unavailable.length > 0) {
    notice(t("insert.pictures-unavailable", { names: unavailable.join(", ") }), 10000);
  }
}

/** Create `folder` and every missing parent; the root and an existing folder are left alone. */
async function ensureFolder(app: App, folder: string): Promise<void> {
  if (folder === "" || folder === "/") return;
  if (app.vault.getAbstractFileByPath(folder) instanceof TFolder) return;
  let path = "";
  for (const segment of folder.split("/")) {
    path = path ? `${path}/${segment}` : segment;
    if (!app.vault.getAbstractFileByPath(path)) await app.vault.createFolder(path);
  }
}
