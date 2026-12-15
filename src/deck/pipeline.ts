import type { DeckSettings } from "../definitions/deck-settings";
import type { Diagnostics } from "../definitions/diagnostics";
import { layoutCard, type LaidOutCard } from "../layout/engine";
import type { CardRenderer, RenderedCard } from "../render/renderer";
import type { LoadedSystem } from "../systems/loader";
import { parseDeckBlock, type DeckSelection } from "./block";
import { applyCopies, type DeckCard, type PhysicalCard } from "./copies";
import { pickCards, selectNotes, sortCards, statblockCardTypeProblem } from "./select";
import { listDeckNotes, type DeckCandidate, type DeckSource } from "./source";

/**
 * A deck note in, its physical cards out in print order: the block parsed,
 * the folders listed, the notes selected, every note rendered with the
 * deck's layer, the cards `notes:` picks kept, the cards sorted and laid
 * out, the copies applied. What
 * comes out is everything the export composes from and nothing it has to
 * compute again.
 */
export interface Deck {
  /** Print order, copies applied. */
  cards: PhysicalCard[];
  /** Baseline → deck. */
  settings: DeckSettings;
  /** One per card type in the deck, in print order of first use; fonts included, for the document to hoist once. */
  stylesheets: string[];
  outputPath: { pdf: string; html: string };
  /** Names of the cards whose content was cut at the type floor. */
  clipped: string[];
}

/** Where the systems come from: the library's `get`, which throws the message the user should see. */
export interface SystemProvider {
  get(id: string): Promise<LoadedSystem>;
}

/**
 * Called as the work goes: once per note rendered, once per card laid out.
 * Rendering and layout are the two stretches long enough to watch; each
 * counts its own units, since a note may render to several cards.
 */
export type DeckProgress = (
  phase: "render" | "layout",
  done: number,
  total: number
) => void;

/**
 * Build the deck a note describes. The document is the one the layout
 * host mounts in — the plugin window's, or the test's. Throws, with the
 * message the user should see, when there is no deck to build: no block,
 * a system that does not load, a `fantasy-statblocks:` card type the
 * system lacks, or no card matching the block. Everything
 * survivable goes to `diagnostics`.
 */
export async function buildDeck(
  text: string,
  path: string,
  source: DeckSource,
  systems: SystemProvider,
  renderer: CardRenderer,
  doc: Document,
  diagnostics: Diagnostics,
  progress: DeckProgress = () => {}
): Promise<Deck> {
  const block = parseDeckBlock(text, path, diagnostics);
  if (!block) throw new Error(`${path}: no cardwright-deck block to build a deck from`);
  const { selection, settings, cardLayer } = block;

  const system = await systems.get(selection.systemId);
  const problem = statblockCardTypeProblem(selection, system);
  if (problem) throw new Error(`${path}: ${problem}`);
  const listed = await listDeckNotes(
    source,
    selection,
    path,
    settings.folderRecursive ?? false,
    diagnostics
  );
  const notes = selectNotes(listed, selection, system, diagnostics);
  if (notes.length === 0) {
    throw new Error(
      `${path}: no cards — ${candidates(selection)} matches the deck block`
    );
  }

  const paint = paintBetween(doc);
  const perNote: {
    candidate: DeckCandidate;
    cards: (RenderedCard & { path: string })[];
  }[] = [];
  for (const [index, candidate] of notes.entries()) {
    const cards = await renderer.render(candidate.note, system, diagnostics, cardLayer);
    perNote.push({
      candidate,
      cards: cards.map((card) => ({ ...card, path: candidate.note.path })),
    });
    progress("render", index + 1, notes.length);
    await paint();
  }
  const rendered = pickCards(perNote, path, diagnostics).map(({ card, times }) => ({
    ...card,
    times,
  }));
  if (rendered.length === 0) {
    throw new Error(
      `${path}: no cards — none of the ${notes.length} selected notes rendered`
    );
  }

  const ordered = sortCards(
    rendered,
    selection.cardTypeIds,
    Object.keys(system.cardTypes)
  );
  const laidOut: DeckCard[] = [];
  const stylesheets = new Map<string, string>();
  const clipped: string[] = [];
  for (const [index, card] of ordered.entries()) {
    if (!stylesheets.has(card.cardTypeId)) {
      stylesheets.set(card.cardTypeId, await system.stylesheet(card.cardTypeId));
    }
    const out: LaidOutCard = await layoutCard(card, system, doc, diagnostics);
    if (out.clipped) clipped.push(out.name);
    laidOut.push({ path: card.path, times: card.times, card: out });
    progress("layout", index + 1, ordered.length);
    await paint();
  }

  return {
    cards: applyCopies(laidOut, settings.cardCopies, diagnostics),
    settings,
    stylesheets: [...stylesheets.values()],
    outputPath: block.outputPath,
    clipped,
  };
}

/**
 * A pause for the page to paint, taken once every hundred milliseconds
 * or so of work. Rendering and layout yield between cards, but only to
 * the microtask queue; without a frame in between, a progress label the
 * caller draws is never seen until the deck is done — and a large deck
 * looks like nothing happening. A frame per card would be a second on a
 * hundred cards; a frame per hundred milliseconds is a tenth of that.
 */
function paintBetween(doc: Document): () => Promise<void> {
  const win = doc.defaultView;
  let last = performance.now();
  return async () => {
    if (!win || performance.now() - last < 100) return;
    await new Promise<void>((resolve) => win.requestAnimationFrame(() => resolve()));
    last = performance.now();
  };
}

/** Where the deck looked, for the message that it found nothing: "no card note under "X" or among the 2 named notes". */
function candidates({ folders, notes }: DeckSelection): string {
  const parts: string[] = [];
  if (folders.length > 0) {
    const under = folders
      .map((folder) => (folder ? `"${folder}"` : "the vault root"))
      .join(", ");
    parts.push(`under ${under}`);
  }
  if (notes.length > 0) {
    parts.push(
      `among the ${notes.length} ${notes.length === 1 ? "note" : "notes"} named`
    );
  }
  return `no card note ${parts.join(" or ")}`;
}
