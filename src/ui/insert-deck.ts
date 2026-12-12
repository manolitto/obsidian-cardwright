import { writeYaml } from "../util/yaml";
import { SELECTION_KEYS } from "../deck/block";
import { CARD_SETTING_KEYS } from "../definitions/card-settings";
import { DECK_SETTING_KEYS } from "../definitions/deck-settings";
import { BASELINE } from "../systems/baseline";
import { translate, type ResolvedLanguage, type StringKey } from "./strings";

/*
 * The `cardwright-deck` block the insert command writes: `system` and
 * `card-type` filled in, then every other key the deck parser knows —
 * the selection keys, the deck settings, the card layer — commented out
 * with a one-line description and the baseline's default. The block is
 * the deck grammar's documentation, in the note where it is edited.
 * Pure; the goldens under `tests/fixtures/` hold it.
 */

/**
 * The block for a system and the card types it should collect, in
 * `language`; with `statblockCardType`, `fantasy-statblocks:` is set to
 * it rather than commented out.
 */
export function buildDeckBlock(
  systemId: string,
  cardTypeIds: readonly string[],
  language: ResolvedLanguage,
  statblockCardType?: string
): string {
  const lines = ["```cardwright-deck", `system: ${systemId}`];
  lines.push(
    cardTypeIds.length === 1
      ? `card-type: ${cardTypeIds[0]}`
      : `card-type: [${cardTypeIds.join(", ")}]`
  );

  const documented = (key: string, description: StringKey): void => {
    lines.push("", `# ${translate(language, description)}`);
    if (key === "fantasy-statblocks" && statblockCardType) {
      lines.push(`${key}: ${statblockCardType}`);
      return;
    }
    const fallback = BASELINE.defaults[key];
    lines.push(fallback === undefined ? `# ${key}:` : `# ${key}: ${flow(fallback)}`);
  };
  for (const key of SELECTION_KEYS) {
    if (key === "system" || key === "card-type") continue;
    documented(key, `deck-key.${key}` as StringKey);
  }
  for (const key of DECK_SETTING_KEYS) documented(key, `deck-key.${key}` as StringKey);
  for (const key of CARD_SETTING_KEYS) documented(key, `card-key.${key}` as StringKey);

  lines.push("```", "");
  return lines.join("\n");
}

/**
 * The one system a folder's card notes agree on — the ids their blocks
 * name, a note naming none left out — or nothing when they name none or
 * several.
 */
export function soleSystem(
  systemIds: readonly (string | undefined)[]
): string | undefined {
  const named = new Set(systemIds.filter((id): id is string => id !== undefined));
  return named.size === 1 ? [...named][0] : undefined;
}

/**
 * The card types a deck for a folder collects: those of the system's
 * `declared` card types its notes use, in the system's order; all of them
 * when the notes use none.
 */
export function deckCardTypes(
  declared: readonly string[],
  used: readonly (string | undefined)[]
): string[] {
  const found = declared.filter((id) => used.includes(id));
  return found.length > 0 ? found : [...declared];
}

/** A default on one line: a scalar as YAML writes it, a list or a map in flow style. */
function flow(value: unknown): string {
  return writeYaml(value, { collectionStyle: "flow", lineWidth: 0 }).trimEnd();
}
