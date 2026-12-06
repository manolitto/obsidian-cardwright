import { getAllTags, type App, type TFile } from "obsidian";
import type { DeckSource, NoteFile } from "./source";

/**
 * The vault as a deck source: the markdown files under a folder, or the
 * one a link reaches, each read, tagged from the metadata cache —
 * frontmatter and inline tags alike, as Obsidian itself knows them.
 */
export class VaultDeckSource implements DeckSource {
  constructor(private readonly app: App) {}

  async listNotes(folder: string, recursive: boolean): Promise<NoteFile[]> {
    const files = this.app.vault
      .getMarkdownFiles()
      .filter((file) => isUnder(file, folder, recursive))
      .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    const out: NoteFile[] = [];
    for (const file of files) out.push(await this.read(file));
    return out;
  }

  async resolveNote(
    target: string,
    fromPath: string
  ): Promise<NoteFile | { path: string } | undefined> {
    const file = this.app.metadataCache.getFirstLinkpathDest(target, fromPath);
    if (!file) return undefined;
    return file.extension === "md" ? this.read(file) : { path: file.path };
  }

  private async read(file: TFile): Promise<NoteFile> {
    const cache = this.app.metadataCache.getFileCache(file);
    const tags = (cache ? getAllTags(cache) : null) ?? [];
    return {
      path: file.path,
      text: await this.app.vault.cachedRead(file),
      tags: tags.map((tag) => tag.replace(/^#/, "")),
    };
  }
}

/** Obsidian names the root's folder `/`; a deck names it `""`. */
function isUnder(file: TFile, folder: string, recursive: boolean): boolean {
  const parent = file.parent?.path === "/" ? "" : (file.parent?.path ?? "");
  if (parent === folder) return true;
  return recursive && (folder === "" || parent.startsWith(`${folder}/`));
}
