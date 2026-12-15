import type { Diagnostics } from "../definitions/diagnostics";
import {
  countStatblocks,
  parseNote,
  statblockNotes,
  type CardNote,
} from "../render/note";
import type { DeckSelection } from "./block";

/**
 * Where a deck's candidate notes come from. The vault answers this in the
 * plugin — its markdown files under a folder or behind a link, with the
 * tags the metadata cache knows each by; a test answers from a fixture
 * folder. The source hands over files; what a file is to the deck — a
 * card note, cards read from its statblocks, or nothing — is decided in
 * one place, `listDeckNotes`. The deck pipeline asks nothing else of the
 * outside world.
 */
export interface DeckSource {
  /** Every markdown file under `folder` (`""` is the vault root), in path order; with `recursive`, its subfolders' too. */
  listNotes(folder: string, recursive: boolean): Promise<NoteFile[]>;

  /**
   * The file a link to `target` from the note at `fromPath` reaches, as a
   * link in that note would: `undefined` when it reaches none, the path
   * alone when the file is not a markdown note.
   */
  resolveNote(
    target: string,
    fromPath: string
  ): Promise<NoteFile | { path: string } | undefined>;
}

/** A markdown file as the source knows it: its text, and the tags the vault knows it by. */
export interface NoteFile {
  path: string;
  text: string;
  /** Frontmatter and inline tags, without the `#`. */
  tags: readonly string[];
}

/** A card note as the deck holds it — with the tags of the file it came from. */
export interface TaggedNote {
  note: CardNote;
  /** Frontmatter and inline tags, without the `#`. */
  tags: readonly string[];
}

/** A candidate note of a deck, marked when the block names it, or cards of it, under `notes:`. */
export interface DeckCandidate extends TaggedNote {
  /**
   * How often `notes:` names it whole — each time is the note once more in
   * the deck. A note someone asked for, so the filter says why it drops one.
   */
  listed?: number;
  /**
   * The cards of the file `notes:` names by `#name`, each with how often —
   * one map for every candidate the file yields, since a name may be any
   * of their cards. `pickCards` reads it.
   */
  cards?: Map<string, number>;
  /** Reached only through `#name` entries: of its cards, only those named print. */
  partial?: true;
  /** Read from a `statblock` block of a note without a `cardwright` block, under `fantasy-statblocks:`. */
  statblock?: true;
}

/**
 * A deck's candidate notes: those under each of its folders, in the order
 * the folders are named and path order within one, then the notes it
 * names, in the order written — each file once, counting how often it is
 * named. A folder named beside a parent listed recursively contributes its
 * notes once; a note named that a folder already holds is that note,
 * named — so a note in a folder and named once prints once, a note named
 * twice (by any spelling) twice. An entry `note#name` counts the card of
 * that name instead; a note reached only that way is marked `partial`.
 *
 * A file with a `cardwright` block is one card note. Under
 * `fantasy-statblocks:`, a file without one yields a card note per
 * `statblock` block (`statblockNotes`); otherwise it is not in the deck.
 * A name that reaches no note, or a note that yields no card, is
 * reported — the latter saying what the deck could read of it.
 */
export async function listDeckNotes(
  source: DeckSource,
  selection: Pick<DeckSelection, "folders" | "notes" | "systemId" | "statblocks">,
  deckPath: string,
  recursive: boolean,
  diagnostics: Diagnostics
): Promise<DeckCandidate[]> {
  const byPath = new Map<string, DeckCandidate[]>();
  const read = (file: NoteFile): DeckCandidate[] => {
    const note = parseNote(file.text, file.path, diagnostics);
    if (note) return [{ note, tags: file.tags }];
    if (!selection.statblocks) return [];
    const card = { system: selection.systemId, cardType: selection.statblocks };
    return statblockNotes(file.text, file.path, card, diagnostics).map((note) => ({
      note,
      tags: file.tags,
      statblock: true,
    }));
  };

  for (const folder of selection.folders) {
    for (const file of await source.listNotes(folder, recursive)) {
      if (!byPath.has(file.path)) byPath.set(file.path, read(file));
    }
  }
  for (const { target, card } of selection.notes) {
    const found = await source.resolveNote(target, deckPath);
    const entry = card === undefined ? target : `${target}#${card}`;
    if (!found) {
      diagnostics.warn(`${deckPath}: notes: "${entry}" — no such note`);
      continue;
    }
    let candidates = byPath.get(found.path);
    if (!candidates) {
      candidates = "text" in found ? read(found) : [];
      if (card !== undefined)
        for (const candidate of candidates) candidate.partial = true;
      byPath.set(found.path, candidates);
    }
    if (candidates.length === 0) {
      diagnostics.warn(
        `${deckPath}: notes: "${entry}" — ${notCardNote(found, selection.statblocks)}`
      );
      continue;
    }
    if (card === undefined) {
      for (const candidate of candidates) {
        candidate.listed = (candidate.listed ?? 0) + 1;
        delete candidate.partial;
      }
      continue;
    }
    const cards = candidates[0]?.cards ?? new Map<string, number>();
    cards.set(card, (cards.get(card) ?? 0) + 1);
    for (const candidate of candidates) candidate.cards = cards;
  }
  return [...byPath.values()].flat();
}

/** Why a named file yields no card: it is no card note — and, when it holds statblocks, what would read them. */
function notCardNote(found: NoteFile | { path: string }, reading?: string): string {
  const statblocks = "text" in found && !reading ? countStatblocks(found.text) : 0;
  if (statblocks === 0) return `${found.path} is not a card note`;
  return `${found.path} is not a card note; its ${statblocks === 1 ? "statblock prints" : `${statblocks} statblocks print`} with fantasy-statblocks: <card type>`;
}
