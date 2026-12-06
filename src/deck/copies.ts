import type { Fold, Hinge } from "../definitions/card-settings";
import type { CardCopies } from "../definitions/deck-settings";
import type { Diagnostics } from "../definitions/diagnostics";
import type { LaidOutCard } from "../layout/engine";
import { CARD_PRESETS, DEFAULT_CARD_PRESET, type CardSize } from "../model/card-size";

/**
 * One card as it goes onto a sheet: a front, a back, or both, settled.
 * The unit the export composes and counts.
 */
export interface PhysicalCard {
  /** The note's name, for messages. */
  name: string;
  cardTypeId: string;
  /**
   * Which printing of which note the card belongs to, counted up through
   * the deck: the cards one note spilled onto share it, each copy has its
   * own. What a fold keeps together.
   */
  group: number;
  /** The size it was laid out at; the export puts each size on sheets of its own. */
  cardSize: CardSize;
  /** Whether its group folds, and how, as its chain resolved it; absent, it does not. */
  fold?: Fold;
  /** Its hinge — gap, outer gap, colour, sides — as its chain resolved it; absent, none was set. */
  hinge?: Hinge;
  front?: string;
  back?: string;
}

/** A laid-out card with the path of the note it came from, which `card-copies` may name. */
export interface DeckCard {
  path: string;
  /** How often the deck holds the note — named twice under `notes:`, twice. Default 1. */
  times?: number;
  card: LaidOutCard;
}

/**
 * The deck's physical cards, each printed as often as it should be, each
 * with the faces its `side` keeps — a card that says `front` contributes
 * no back, and a deck of such cards prints no back pages at all.
 *
 * Copies multiply physical cards, not notes: a card whose text spilled onto
 * three faces, printed twice, is six physical cards, the two runs
 * consecutive. How often is the deck's `card-copies` entry for the card if
 * there is one, else the card's own `copies` — the setting the chain
 * resolved through system, card type, deck and note — else once; times
 * how often the deck holds the note, so a note named twice under `notes:`
 * with `copies: 3` is six. An entry
 * names a card by vault path, path without `.md`, note name or card name; one
 * that names no card in the deck is reported, since it is most likely a typo.
 */
export function applyCopies(
  cards: readonly DeckCard[],
  overrides: readonly CardCopies[] | undefined,
  diagnostics: Diagnostics
): PhysicalCard[] {
  const matched = new Set<CardCopies>();
  const out: PhysicalCard[] = [];
  let group = 0;

  for (const { path, times = 1, card } of cards) {
    const override =
      overrides?.filter((entry) => names(entry.name, path, card.name)) ?? [];
    for (const entry of override) matched.add(entry);
    const count = times * (override.at(-1)?.copies ?? card.settings.copies ?? 1);

    const side = card.settings.side ?? "both";
    for (let i = 0; i < count; i++, group++) {
      for (const faces of card.cards) {
        out.push({
          name: card.name,
          cardTypeId: card.cardTypeId,
          group,
          cardSize: card.settings.cardSize ?? CARD_PRESETS[DEFAULT_CARD_PRESET],
          ...(card.settings.fold === undefined ? {} : { fold: card.settings.fold }),
          ...(card.settings.hinge === undefined ? {} : { hinge: card.settings.hinge }),
          ...(faces.front === undefined || side === "back" ? {} : { front: faces.front }),
          ...(faces.back === undefined || side === "front" ? {} : { back: faces.back }),
        });
      }
    }
  }

  for (const entry of overrides ?? []) {
    if (!matched.has(entry)) {
      diagnostics.warn(`card-copies: "${entry.name}" names no card in the deck`);
    }
  }
  return out;
}

/**
 * Whether a `card-copies` entry names the card: by its note's path, with
 * or without `.md`, the note's name, or the card's own name — so a note
 * whose statblocks print as several cards is named whole by its name.
 */
function names(key: string, path: string, name: string): boolean {
  const stem = path.replace(/\.md$/i, "");
  return (
    key === path ||
    key === stem ||
    key === stem.slice(stem.lastIndexOf("/") + 1) ||
    key === name
  );
}
