import { MarkdownView, TFolder, type App, type TFile } from "obsidian";
import type { DeckSource } from "../deck/source";
import { IGNORE_DIAGNOSTICS } from "../definitions/diagnostics";
import { noteCardTypeId, noteSystemId } from "../render/card";
import type { SystemEntry } from "../settings/types";
import { notice } from "./export-run";
import { buildDeckBlock, deckCardTypes, soleSystem } from "./insert-deck";
import {
  availableNotePath,
  buildCardBlock,
  replaceLines,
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
 * Pick a system and card type, create a sample note for it in `folder` —
 * else where Obsidian puts a new note — and open it. Returns the note, or
 * nothing when the pickers were dismissed.
 */
export function createSampleNote(
  context: SampleContext,
  options: { folder?: string; scope?: PickerScope } = {}
): Promise<TFile | undefined> {
  return reported(() => createNote(context, options));
}

async function createNote(
  context: SampleContext,
  options: { folder?: string; scope?: PickerScope }
): Promise<TFile | undefined> {
  const { app } = context;
  const picked = await pick(context, options.scope);
  if (!picked) return undefined;
  const block = buildCardBlock(picked.system, picked.cardType, uiLanguage(), "sample");

  const folder =
    options.folder ??
    app.fileManager.getNewFileParent(app.workspace.getActiveFile()?.path ?? "").path;
  await ensureFolder(app, folder);
  const path = availableNotePath(
    folder,
    sampleNoteName(
      picked.system.declaration.name,
      Object.keys(picked.system.cardTypes).length > 1
        ? picked.cardType.declaration.id
        : undefined
    ),
    (candidate) => app.vault.getAbstractFileByPath(candidate) !== null
  );
  const file = await app.vault.create(path, block);
  await writePictures(context, picked, block, file.path);
  await openCreated(app, file);
  return file;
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
    const notes = (await source.listNotes(folder, true, IGNORE_DIAGNOSTICS)).map(
      ({ note }) => note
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
    const file = await app.vault.create(path, block);
    await openCreated(app, file);
    return file;
  });
}

/**
 * Open a note just created in a new tab, so nothing the reader has open
 * is replaced, with the cursor after its block — live preview then shows
 * the card or the deck rather than the source the cursor would sit in.
 */
async function openCreated(app: App, file: TFile): Promise<void> {
  const leaf = app.workspace.getLeaf("tab");
  await leaf.openFile(file, { active: true });
  if (leaf.view instanceof MarkdownView) {
    const editor = leaf.view.editor;
    editor.setCursor({ line: editor.lastLine(), ch: 0 });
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
