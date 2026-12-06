/// <reference types="vite/client" />
import type { DeckSource, NoteFile } from "../../../src/deck/source";
import type { ImageSource } from "../../../src/render/images";
import { CardRenderer, type RenderedCard } from "../../../src/render/renderer";
import { loadNoteYaml } from "../../../src/render/yaml";
import { TemplateEngine } from "../../../src/templates/engine";
import { renderNote } from "../../helpers/render";

/**
 * The fixture notes under `tests/fixtures/`, as the browser sees them. There
 * is no file system on this side: vite hands every note over as text and
 * every picture beside one as a `data:` URI, both through `import.meta.glob`,
 * and the render itself is the same one the node harness runs. A note one
 * folder further down (`pf2e/statblocks/`) is a deck's alone — no golden
 * fixture of its own.
 */

const notes = import.meta.glob(["../../fixtures/*/*.md", "../../fixtures/*/*/*.md"], {
  query: "?raw",
  import: "default",
}) as Record<string, () => Promise<string>>;

const images = import.meta.glob("../../fixtures/*/*.{png,jpg,jpeg,webp,gif,svg}", {
  query: "?inline",
  import: "default",
}) as Record<string, () => Promise<string>>;

export interface Fixture {
  system: string;
  /** The note's basename without `.md` — which is also the name a card falls back to. */
  name: string;
  /** The note's path as vite keys it, relative to this file. */
  path: string;
}

/** Every fixture note, in path order. A `_` name is the harness's — the deck note — not a card. */
export function listFixtures(): Fixture[] {
  return Object.keys(notes)
    .filter((path) => path.split("/").length === 5)
    .sort()
    .map((path) => {
      const [system = "", file = ""] = path.split("/").slice(-2);
      return { system, name: file.slice(0, -3), path };
    })
    .filter((fixture) => !fixture.name.startsWith("_"));
}

/**
 * A fixture deck note as text with its path. A system's name is its folder's
 * `_deck.md`; a further deck beside it is named by its file,
 * `5e_2024/_deck-spells`. `file` is that file without `.md`, relative to the
 * fixture root — the stem the deck's goldens and exports are written under.
 */
export async function deckNote(
  deck: string
): Promise<{ text: string; path: string; file: string }> {
  const file = deck.includes("/") ? deck : `${deck}/_deck`;
  const path = `../../fixtures/${file}.md`;
  const load = notes[path];
  if (!load) throw new Error(`${path}: no deck note`);
  return { text: await load(), path, file };
}

/**
 * A deck source over the fixture folders: the notes under a folder, tagged
 * from their frontmatter. What the vault does with its metadata cache,
 * done from the notes alone. A link resolves by path, with or without
 * `.md`, or by the note's name — the part of Obsidian's link resolution
 * the fixtures need.
 */
export const fixtureDeckSource: DeckSource = {
  async listNotes(folder, recursive) {
    const out: NoteFile[] = [];
    for (const path of Object.keys(notes).sort()) {
      if (!path.startsWith(`${folder}/`)) continue;
      const rest = path.slice(folder.length + 1);
      if (!recursive && rest.includes("/")) continue;
      // A `_` name is the harness's — the deck note, an insert golden — not a card.
      if (rest.slice(rest.lastIndexOf("/") + 1).startsWith("_")) continue;
      const file = await readFixtureNote(path);
      if (file) out.push(file);
    }
    return out;
  },

  async resolveNote(target) {
    const file = target.toLowerCase().endsWith(".md") ? target : `${target}.md`;
    const path = Object.keys(notes)
      .sort()
      .find((candidate) => candidate === file || candidate.endsWith(`/${file}`));
    return path === undefined ? undefined : readFixtureNote(path);
  },
};

async function readFixtureNote(path: string): Promise<NoteFile | undefined> {
  const load = notes[path];
  if (!load) return undefined;
  const text = await load();
  return { path, text, tags: frontmatterTags(frontmatterOf(text)) };
}

/** The frontmatter's `tags:`, read through the note loader, or `undefined`. */
function frontmatterOf(text: string): unknown {
  const match = /^---\n([\s\S]*?)\n---/.exec(text.replace(/\r\n?/g, "\n"));
  const doc: unknown = match ? loadNoteYaml(match[1] ?? "") : undefined;
  return typeof doc === "object" && doc !== null
    ? (doc as Record<string, unknown>)["tags"]
    : undefined;
}

function frontmatterTags(raw: unknown): string[] {
  const items = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  return items.map((tag) => String(tag).replace(/^#/, ""));
}

/** The renderer the deck tests build with: the real engine over the fixture folder's pictures. */
export function fixtureRenderer(): CardRenderer {
  return new CardRenderer(new TemplateEngine(), fixtureImages);
}

/** The cards a fixture note yields, each with every face its card type declares. */
export async function renderFixture(fixture: Fixture): Promise<RenderedCard[]> {
  const load = notes[fixture.path];
  if (!load) throw new Error(`${fixture.path}: not a fixture`);
  return renderNote(await load(), fixture.path, fixture.system, fixtureImages);
}

/** Pictures come from the fixture folder, by the link's basename. */
const fixtureImages: ImageSource = {
  async resolve(link, fromNotePath) {
    const folder = fromNotePath.slice(0, fromNotePath.lastIndexOf("/"));
    const file = link.replace(/#.*$/, "").split("/").pop() ?? "";
    return images[`${folder}/${file}`]?.();
  },
};
