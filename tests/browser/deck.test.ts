import { describe, expect, it } from "vitest";
import { commands } from "vitest/browser";
import { buildDeck, type DeckProgress } from "../../src/deck/pipeline";
import type { DeckSource } from "../../src/deck/source";
import { collectDiagnostics } from "../../src/definitions/diagnostics";
import { composeDeck, compositionText } from "../../src/export/compose";
import { loadedSystem } from "../helpers/render";
import { deckNote, fixtureDeckSource, fixtureRenderer } from "./helpers/fixtures";

declare module "vitest/browser" {
  interface BrowserCommands {
    deckGolden(file: string, actual: string): Promise<string | undefined>;
  }
}

/**
 * The deck pipeline over each bundled system's fixture folder: the `_deck.md`
 * beside the fixtures is the deck note, every other note is a candidate, and
 * what comes out is the physical cards in print order. Run in the browser
 * because every card is laid out on the way.
 */

const systems = { get: (id: string) => loadedSystem(id) };

async function build(deck: string, text?: string, progress?: DeckProgress) {
  const note = await deckNote(deck);
  const diagnostics = collectDiagnostics();
  const built = await buildDeck(
    text ?? note.text,
    note.path,
    fixtureDeckSource,
    systems,
    fixtureRenderer(),
    document,
    diagnostics,
    progress
  );
  return { built, diagnostics };
}

const names = (cards: { name: string }[]): string[] => cards.map((c) => c.name);

describe("buildDeck over the fixture folders", () => {
  it("simple: every note, one card each, in name order, clean", async () => {
    const { built, diagnostics } = await build("simple");
    expect(diagnostics.messages).toEqual([]);
    expect(names(built.cards)).toEqual([
      "Cloak of the Marsh",
      "lantern-of-revealing",
      "laterne-der-enthuellung",
      "linked-reference",
      "no-card-type-label",
      "no-card-type-named",
      "Rope of Climbing",
      "Wand of Embers",
    ]);
    expect(
      built.cards.every((c) => c.cardSize.width === 63 && c.cardSize.height === 88)
    ).toBe(true);
    expect(built.stylesheets).toHaveLength(1);
    expect(built.settings.paperSize).toEqual({
      width: 210,
      height: 297,
      orientation: "auto",
    });
    expect(built.outputPath).toEqual({
      pdf: "../../fixtures/simple/_deck.pdf",
      html: "../../fixtures/simple/_deck.html",
    });
    expect(built.cards.every((c) => c.front && c.back)).toBe(true);
  });

  it("dragonbane: grouped as card-type: lists them, the German cards, every card on the deck's poker", async () => {
    const { built, diagnostics } = await build("dragonbane");
    expect(diagnostics.messages).toEqual([]);
    expect(built.cards.map((c) => `${c.cardTypeId}/${c.name}`)).toEqual([
      "generic/Deckblatt",
      "generic/Hausregel",
      "gear/Fischspeer",
      "creature/Knochensammler",
      "creature/Knochensammler",
      "creature/Moorschleicher",
      "creature/Moorschleicher",
      "rule/Glutfunken",
      "rule/Nebelweberei",
      "rule/Nebelweberei",
      "roll-table/Fischfang",
      "roll-table/Fischfang",
      "roll-table/Fischfang",
    ]);
    expect(
      new Set(built.cards.map((c) => `${c.cardSize.width} × ${c.cardSize.height}`))
    ).toEqual(new Set(["63 × 88"]));
    expect(built.stylesheets).toHaveLength(5);
  });

  it("dragonbane folded: each note's cards side by side, a table note's rows never", async () => {
    const { built } = await build("dragonbane");
    const { pages, grid } = composeDeck({
      ...built,
      cards: built.cards.map((card) => ({ ...card, fold: "strip" as const })),
    });
    // The deck writes `A4 portrait`: three across, three down.
    expect(grid).toMatchObject({ paper: { width: 210 }, columns: 3, rows: 3 });
    const folded = pages
      .filter((page) => page.side === "front")
      .flatMap((page) => page.cells)
      .filter((cell) => cell.fold !== undefined)
      .map((cell) => `${cell.name} ${cell.fold!.panel}/${cell.fold!.panels}`);
    expect(folded).toEqual([
      "Knochensammler 1/2",
      "Knochensammler 2/2",
      "Moorschleicher 1/2",
      "Moorschleicher 2/2",
      "Nebelweberei 1/2",
      "Nebelweberei 2/2",
    ]);
    // The single cards come first, as the deck reaches them first: seven on the first
    // sheet, Fischfang's rows among them. The folds follow on a sheet of their own,
    // one to a row — none fits beside another, and no single card joins them.
    const rows = pages
      .filter((page) => page.side === "front")
      .map((page) => [...new Set(page.cells.map((c) => c.y))].length);
    expect(rows).toEqual([3, 3]);
    expect(pages.map((page) => page.cells.length)).toEqual([7, 7, 6, 6]);
  });

  it("dragonbane folded with a gap: a hinge between the panels of each fold", async () => {
    // The gap is a card setting: written in the deck block, it reaches every
    // card through the chain, and the composer reads it off the cards.
    const deck = await deckNote("dragonbane");
    const { built } = await build(
      "dragonbane",
      deck.text.replace(
        "```cardwright-deck\n",
        "```cardwright-deck\nfold: cover\nhinge: { gap: 3 }\n"
      )
    );
    expect(built.cards.every((c) => c.hinge?.gap === 3)).toBe(true);
    const { pages, grid } = composeDeck(built);
    // `A4 portrait` inside 10 mm: three cards across, edge to edge, where a row holds no
    // fold; a two-card fold with its 3 mm hinge leaves no room for a card beside it.
    expect(grid).toMatchObject({ paper: { width: 210 }, columns: 3 });
    expect(pages.map((page) => page.cells.length)).toEqual([7, 7, 6, 6]);
    const hinges = pages.filter((page) => page.side === "front").flatMap((p) => p.hinges);
    expect(hinges).toHaveLength(3);
    expect(
      pages.filter((page) => page.side === "back").every((p) => p.hinges.length === 0)
    ).toBe(true);
  });

  it("eiserne-zeit: the German cards only, plain paper, no cut marks", async () => {
    const { built, diagnostics } = await build("eiserne-zeit");
    expect(diagnostics.messages).toEqual([]);
    expect(names(built.cards)).not.toContain("hawk-hood");
    expect(names(built.cards)).toContain("Beizjagd");
    expect(built.settings.paperBackground).toBe("plain");
    expect(built.settings.cutMarks?.enabled).toBe(false);
    expect(built.settings.cutMarks?.length).toBe(3); // the baseline's geometry, kept
  });

  it("reports progress once per note rendered and once per card laid out", async () => {
    const calls: [string, number, number][] = [];
    const { built } = await build("simple", undefined, (phase, done, total) =>
      calls.push([phase, done, total])
    );
    const render = calls.filter(([phase]) => phase === "render");
    const layout = calls.filter(([phase]) => phase === "layout");
    expect(render.map(([, done]) => done)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(render.every(([, , total]) => total === 8)).toBe(true);
    expect(layout.map(([, done]) => done)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(built.cards).toHaveLength(8);
  });

  it("applies a card-copies override and warns about one that names nothing", async () => {
    const { built, diagnostics } = await build(
      "simple",
      "```cardwright-deck\nsystem: simple\ncard-copies:\n  - { name: linked-reference, copies: 3 }\n  - { name: Nobody, copies: 2 }\n```"
    );
    expect(names(built.cards).filter((n) => n === "linked-reference")).toHaveLength(3);
    expect(built.cards).toHaveLength(10);
    expect(diagnostics.matching('card-copies: "Nobody" names no card')).toHaveLength(1);
  });

  it("prints a deck of two card sizes, each size on sheets of its own, the paper one way round", async () => {
    const deck = await deckNote("dragonbane");
    const built = await buildDeck(
      "```cardwright-deck\nsystem: dragonbane\ncard-languages: de\npaper-size: A4\n```",
      deck.path,
      fixtureDeckSource,
      systems,
      fixtureRenderer(),
      document,
      collectDiagnostics()
    );
    const size = (c: { cardSize: { width: number; height: number } }) =>
      `${c.cardSize.width} × ${c.cardSize.height}`;
    expect(new Set(built.cards.map(size))).toEqual(new Set(["63 × 88", "88.9 × 127"]));
    const { pages } = composeDeck(built);
    // Poker first — the deck reaches it first — then the creatures, on sheets of their own.
    const fronts = pages.filter((p) => p.side === "front");
    expect(fronts.map((p) => `${p.grid.card.width}:${p.cells.length}`)).toEqual([
      "63:9",
      "88.9:3",
    ]);
    expect(
      fronts[1]!.cells.map((c) => c.cardTypeId).every((id) => id === "creature")
    ).toBe(true);
    expect(
      new Set(pages.map((p) => `${p.grid.paper.width} × ${p.grid.paper.height}`))
    ).toEqual(new Set(["210 × 297"]));
  });

  it("takes the notes it names instead of its folder, and reports those it cannot take", async () => {
    const { built, diagnostics } = await build(
      "simple",
      [
        "```cardwright-deck",
        "system: simple",
        "notes:",
        "  - Rope of Climbing",
        "  - [[Cloak of the Marsh|the cloak]]",
        "  - dragonbane/Fischspeer",
        "  - Nowhere",
        "```",
      ].join("\n")
    );
    expect(names(built.cards)).toEqual(["Cloak of the Marsh", "Rope of Climbing"]);
    expect(diagnostics.messages).toEqual([
      expect.stringMatching(/notes: "Nowhere" — no such note$/),
      expect.stringMatching(
        /Fischspeer\.md: named under notes:, but its system is dragonbane, and the deck is simple; not in the deck$/
      ),
    ]);
  });

  it("prints a note as often as it is named, times its copies", async () => {
    const { built } = await build(
      "simple",
      '```cardwright-deck\nsystem: simple\ncopies: 2\nnotes: [Rope of Climbing, Cloak of the Marsh, "[[Rope of Climbing]]"]\n```'
    );
    expect(names(built.cards)).toEqual([
      ...Array<string>(2).fill("Cloak of the Marsh"),
      ...Array<string>(4).fill("Rope of Climbing"),
    ]);
  });

  it("prints the cards of a table note it names by #name, and reports a name none carries", async () => {
    const { built, diagnostics } = await build(
      "dragonbane",
      [
        "```cardwright-deck",
        "system: dragonbane",
        "card-size: poker",
        "notes:",
        "  - Fischfang#Schlickaal",
        "  - Fischfang#Nebelbarsch",
        '  - "[[Fischfang#Nebelbarsch]]"',
        "  - Fischfang#Hecht",
        "```",
      ].join("\n")
    );
    const caught = (front = ""): string =>
      ["Nebelbarsch", "Schlickaal", "Fischfang"].find((fish) => front.includes(fish)) ??
      "?";
    expect(built.cards.map((c) => `${c.name}/${caught(c.front)}`)).toEqual([
      "Fischfang/Nebelbarsch",
      "Fischfang/Nebelbarsch",
      "Fischfang/Schlickaal",
    ]);
    expect(diagnostics.messages).toEqual([
      expect.stringMatching(
        /notes: no card named "Hecht" in .*Fischfang\.md; its cards: Nebelbarsch, Schlickaal, Fischfang$/
      ),
    ]);
  });

  it("adds the notes it names to its folder's, each once", async () => {
    const { built } = await build(
      "simple",
      "```cardwright-deck\nsystem: simple\nfolder: ../../fixtures/simple\nnotes: [Rope of Climbing]\n```"
    );
    expect(built.cards).toHaveLength(8);
  });

  it("fails a note without a deck block, and a deck that matches no card", async () => {
    const deck = await deckNote("simple");
    const run = (text: string) =>
      buildDeck(
        text,
        deck.path,
        fixtureDeckSource,
        systems,
        fixtureRenderer(),
        document,
        collectDiagnostics()
      );
    await expect(run("# Not a deck")).rejects.toThrow("no cardwright-deck block");
    await expect(
      run("```cardwright-deck\nsystem: simple\ninclude-tags-all: nothing-has-this\n```")
    ).rejects.toThrow("no cards");
  });

  it("takes its notes from the source it is given", async () => {
    // Two notes of one size are a deck; the source decides what is under a folder.
    const memory: DeckSource = {
      listNotes: () =>
        Promise.resolve(
          ["Zwerg", "Elf"].map((name) => ({
            path: `Volk/${name}.md`,
            text: `\`\`\`cardwright\ncard:\n  system: simple\ndata:\n  name: ${name}\n\`\`\``,
            tags: [],
          }))
        ),
      resolveNote: () => Promise.resolve(undefined),
    };
    const built = await buildDeck(
      "```cardwright-deck\nsystem: simple\ncopies: 2\n```",
      "Volk/Deck.md",
      memory,
      systems,
      fixtureRenderer(),
      document,
      collectDiagnostics()
    );
    expect(names(built.cards)).toEqual(["Elf", "Elf", "Zwerg", "Zwerg"]);
    expect(built.outputPath.pdf).toBe("Volk/Deck.pdf");
  });
});

describe("a deck under fantasy-statblocks:", () => {
  it("prints each statblock of a note without a card block as a card of its own, beside the card notes", async () => {
    const { built, diagnostics } = await build("pf2e/statblocks/_deck");
    expect(diagnostics.messages).toEqual([]);
    expect(built.cards.map((c) => `${c.cardTypeId}/${c.name}/${c.group}`)).toEqual([
      "creature/Bog Wisp/0",
      "creature/Lantern Moth/1",
      "creature/Mire Hound/2",
    ]);
    const wisp = built.cards[0]?.front ?? "";
    // Only the block: not the frontmatter's hp, not the note's text or field.
    expect(wisp).toContain("14");
    expect(wisp).not.toContain("999");
    expect(wisp).not.toContain("bog road");
    expect(wisp).toContain('lang="en"');
  });

  it("prints none of them without the key", async () => {
    const deck = await deckNote("pf2e/statblocks/_deck");
    const { built } = await build(
      "pf2e/statblocks/_deck",
      deck.text.replace("fantasy-statblocks: creature\n", "")
    );
    expect(names(built.cards)).toEqual(["Lantern Moth"]);
  });

  it("names a note's statblock cards by the note, under card-copies and notes:", async () => {
    const deck = await deckNote("pf2e/statblocks/_deck");
    const { built } = await build(
      "pf2e/statblocks/_deck",
      deck.text.replace(
        "language: en\n",
        'language: en\nnotes: ["Mire Creatures"]\ncard-copies: [{ name: Mire Creatures, copies: 2 }]\n'
      )
    );
    expect(built.cards.map((c) => `${c.name}/${c.group}`)).toEqual([
      "Bog Wisp/0",
      "Bog Wisp/1",
      "Mire Hound/2",
      "Mire Hound/3",
    ]);
  });

  it("fails a card type the system does not have, naming those it has", async () => {
    const deck = await deckNote("pf2e/statblocks/_deck");
    await expect(
      build(
        "pf2e/statblocks/_deck",
        deck.text.replace("fantasy-statblocks: creature", "fantasy-statblocks: monster")
      )
    ).rejects.toThrow("fantasy-statblocks: monster is not a card type of pf2e; it has ");
  });
});

/**
 * The composition goldens: each fixture deck onto pages, as text —
 * `tests/fixtures/<system>/_deck.compose.txt`, and beside a further deck
 * `_deck-<name>.compose.txt`. Page count, then per page
 * each cell's side, place and name, so a card that moved reads as one
 * line. `UPDATE_GOLDENS=1` rewrites them.
 */
describe.each([
  "simple",
  "dragonbane",
  "eiserne-zeit",
  "pf2e",
  "mini-d20",
  "dcc",
  "dino-island",
  "tor2e",
  "sw",
  "troubleshooters",
  "5e_2014",
  "5e_2024",
  "dftq",
  "daggerheart",
  "5e_2024/_deck-spells",
  "pf2e/statblocks/_deck",
])("the %s deck composes", (deck) => {
  it("as its composition golden says", async () => {
    const { built } = await build(deck);
    const { pages, grid } = composeDeck(built);
    const actual = compositionText(pages, grid);
    const { file } = await deckNote(deck);
    const golden = await commands.deckGolden(file, actual);
    expect(
      golden,
      `${file}.compose.txt is missing — run with UPDATE_GOLDENS=1 to write it`
    ).toBeDefined();
    expect(actual).toBe(golden);
  });
});
