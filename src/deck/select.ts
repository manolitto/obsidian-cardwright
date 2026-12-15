import type { Diagnostics } from "../definitions/diagnostics";
import { noteCardTypeId } from "../render/card";
import type { CardNote } from "../render/note";
import type { DeckSelection } from "./block";
import type { DeckCandidate } from "./source";

/**
 * Which of a folder's card notes are the deck, and in what order its cards
 * come out. Two steps with a render between them: the filter reads what a
 * note declares and runs before anything is rendered; the sort reads
 * `roll-min`, which a table note has once per row and a German note under
 * an alias, so it runs on the cards the render produced.
 */

/** What the filter reads of a system: its card types, in declaration order, with the language each resolves to. */
export interface SelectionSystem {
  id: string;
  cardTypes: Record<string, { cardSettings: { language?: string } }>;
}

/**
 * The notes the selection keeps, in the order given. Every filter is a
 * conjunction; an empty list filters nothing. A folder's note of another
 * system, or of a card type the deck does not list, is left out silently —
 * that is what the deck asked for. A note the deck names under `notes:`,
 * whole or a card of it, is held to the same filters, but one they drop is reported with the reason:
 * someone asked for it by name. So is a card note that names no system at
 * all: it can be in no deck, and someone should hear it.
 *
 * A card read from a statblock passes the card-type filter: its card type
 * is the one `fantasy-statblocks:` gave it, and `card-type:` speaks for
 * the deck's card notes.
 */
export function selectNotes<T extends DeckCandidate>(
  notes: readonly T[],
  selection: DeckSelection,
  system: SelectionSystem,
  diagnostics: Diagnostics
): T[] {
  const cardTypeIds = new Set(selection.cardTypeIds);
  const languages = new Set(selection.languages);

  return notes.filter(({ note, tags, listed, cards, statblock }) => {
    const drop = (reason: string): false => {
      if (listed || cards) {
        diagnostics.warn(
          `${note.path}: named under notes:, but ${reason}; not in the deck`
        );
      }
      return false;
    };

    const systemId = String(note.card["system"] ?? "")
      .trim()
      .toLowerCase();
    if (!systemId) {
      diagnostics.warn(
        `${note.path}: the cardwright block names no system:; not in the deck`
      );
      return false;
    }
    if (systemId !== system.id) {
      return drop(`its system is ${systemId}, and the deck is ${system.id}`);
    }

    const cardTypeId = noteCardTypeId(note, system);
    if (
      !statblock &&
      cardTypeIds.size > 0 &&
      (cardTypeId === undefined || !cardTypeIds.has(cardTypeId))
    ) {
      return drop(
        `${cardTypeId === undefined ? "it has no card type" : `its card type is ${cardTypeId}`}, and the deck takes ${selection.cardTypeIds.join(", ")}`
      );
    }

    if (!matchesTags(tags, selection))
      return drop("its tags fail the deck's tag filters");

    if (languages.size > 0) {
      const language = noteLanguage(note, cardTypeId, system);
      // A card whose chain names no language prints in none; there is
      // nothing to hold the filter against, so it passes.
      if (language && !languages.has(language)) {
        return drop(
          `it prints in ${language}, and the deck takes ${selection.languages.join(", ")}`
        );
      }
    }
    return true;
  });
}

/**
 * What is wrong with the deck's `fantasy-statblocks:` card type, as the
 * message to show — or `undefined` when it is unset or one of the
 * system's card types.
 */
export function statblockCardTypeProblem(
  selection: Pick<DeckSelection, "statblocks">,
  system: SelectionSystem
): string | undefined {
  const id = selection.statblocks;
  if (id === undefined || id in system.cardTypes) return undefined;
  return `fantasy-statblocks: ${id} is not a card type of ${system.id}; it has ${Object.keys(system.cardTypes).join(", ")}`;
}

function matchesTags(noteTags: readonly string[], selection: DeckSelection): boolean {
  const tags = new Set(noteTags.map((tag) => tag.replace(/^#/, "").toLowerCase()));
  const has = (tag: string): boolean => tags.has(tag);
  const { includeTagsAll, includeTagsAny, excludeTagsAny, excludeTagsAll } = selection;
  if (includeTagsAll.length > 0 && !includeTagsAll.every(has)) return false;
  if (includeTagsAny.length > 0 && !includeTagsAny.some(has)) return false;
  if (excludeTagsAny.length > 0 && excludeTagsAny.some(has)) return false;
  if (excludeTagsAll.length > 0 && excludeTagsAll.every(has)) return false;
  return true;
}

/**
 * The language a note's card prints in, as far as the note and the system
 * decide it: the block's own `language:`, else the card type's resolved
 * one. The deck's layer is not consulted — it applies to every card alike
 * and could not tell one from another.
 */
function noteLanguage(
  note: CardNote,
  cardTypeId: string | undefined,
  system: SelectionSystem
): string {
  const own = String(note.card["language"] ?? "")
    .trim()
    .toLowerCase();
  if (own) return own;
  return (cardTypeId && system.cardTypes[cardTypeId]?.cardSettings.language) ?? "";
}

// ── The pick ───────────────────────────────────────────────────────

/** A card with how often the deck prints it, before its own copies. */
export interface PickedCard<C> {
  card: C;
  times: number;
}

/**
 * The cards of the selected notes that print, each with how often: the
 * times `notes:` names its note whole, plus the times it names the card
 * by `#name` (the card's `title`) — at least once for a note the deck
 * holds anyway, so a note in a folder and one of its cards named once
 * prints that card once. A note reached only through `#name` entries
 * keeps only the cards named. Runs on cards, since a table row's name is
 * known only once the note is resolved.
 *
 * A `#name` that matches none of the note's cards is reported, once per
 * note, with the names it has.
 */
export function pickCards<C extends { title: string }>(
  notes: readonly { candidate: DeckCandidate; cards: readonly C[] }[],
  deckPath: string,
  diagnostics: Diagnostics
): PickedCard<C>[] {
  const out: PickedCard<C>[] = [];
  const seen = new Map<Map<string, number>, { path: string; titles: Set<string> }>();
  for (const { candidate, cards } of notes) {
    const named = candidate.cards;
    let titles: Set<string> | undefined;
    if (named) {
      const entry = seen.get(named) ?? { path: candidate.note.path, titles: new Set() };
      seen.set(named, entry);
      titles = entry.titles;
    }
    for (const card of cards) {
      titles?.add(card.title);
      const times = (candidate.listed ?? 0) + (named?.get(card.title) ?? 0);
      if (times > 0) out.push({ card, times });
      else if (!candidate.partial) out.push({ card, times: 1 });
    }
  }
  for (const [named, { path, titles }] of seen) {
    for (const name of named.keys()) {
      if (titles.has(name)) continue;
      diagnostics.warn(
        `${deckPath}: notes: no card named "${name}" in ${path}${titles.size > 0 ? `; its cards: ${[...titles].join(", ")}` : ""}`
      );
    }
  }
  return out;
}

// ── The sort ───────────────────────────────────────────────────────

/** What the sort reads of a card. A rendered card and a laid-out one both are one. */
export interface SortableCard {
  cardTypeId: string;
  name: string;
  /** The lower bound of the card's roll range, when it has one. */
  rollMin?: number;
}

/**
 * Print order: grouped by card type — the deck's `card-type:` order, then
 * the system's declaration order — and within a group by `roll-min`
 * ascending, cards without one after, then by name. Names collate as a
 * reader expects: case and accents do not separate, and `Wolf 2` comes
 * before `Wolf 10`. Stable, so equal cards keep the order they came in.
 */
export function sortCards<T extends SortableCard>(
  cards: readonly T[],
  declaredOrder: readonly string[],
  systemOrder: readonly string[]
): T[] {
  const group = (card: SortableCard): number => {
    const declared = declaredOrder.indexOf(card.cardTypeId);
    if (declared >= 0) return declared;
    const system = systemOrder.indexOf(card.cardTypeId);
    return declaredOrder.length + (system >= 0 ? system : systemOrder.length);
  };
  return [...cards].sort((a, b) => {
    const byGroup = group(a) - group(b);
    if (byGroup !== 0) return byGroup;
    if (a.cardTypeId !== b.cardTypeId) return a.cardTypeId < b.cardTypeId ? -1 : 1;
    const byRoll = (a.rollMin ?? Infinity) - (b.rollMin ?? Infinity);
    if (byRoll !== 0 && !Number.isNaN(byRoll)) return byRoll;
    return NAME_ORDER.compare(a.name, b.name);
  });
}

const NAME_ORDER = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
