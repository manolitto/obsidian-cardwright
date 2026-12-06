/*
 * The bundle-size budget.
 *
 * Every bundled system's fonts and images travel inside `main.js` as base64,
 * so the bundle grows silently whenever a system gains an asset. The budget
 * is a ratchet, not a target: lower it whenever the bundle shrinks, and never
 * raise it without the commit message saying what the new bytes are for.
 * A system's sample pictures do not count: they are downloaded when needed,
 * not embedded (see `generate-manifest.mjs`).
 *
 * Beneath the ratchet lies a fixed line it may never cross. Obsidian Sync's
 * Standard plan syncs no file over 5 MB, so a larger `main.js` silently never
 * reaches a reader's other devices, while the manifest and the stylesheet do.
 * The line keeps half a megabyte of that clear.
 *
 * Runs after `npm run build`; fails the build when `main.js` is over either.
 */

import { statSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The ratchet, in KiB. */
const BUDGET_KIB = 4089;

/** The line no budget may cross, in bytes: Obsidian Sync's 5 MB file limit, less a margin. */
const SYNC_CEILING_BYTES = 4_500_000;

const path = resolve(ROOT, "main.js");
let bytes;
try {
  bytes = statSync(path).size;
} catch {
  console.error("check-bundle-size: main.js not found — run `npm run build` first.");
  process.exit(1);
}

const kib = bytes / 1024;
const line = `main.js: ${kib.toFixed(0)} KiB (budget ${BUDGET_KIB} KiB)`;

if (bytes > SYNC_CEILING_BYTES) {
  console.error(
    `${line} — OVER ${SYNC_CEILING_BYTES} BYTES: Obsidian Sync's Standard plan ` +
      "would not carry main.js past 5 MB; shrink it rather than raise this line."
  );
  process.exit(1);
}
if (kib > BUDGET_KIB) {
  console.error(`${line} — OVER BUDGET`);
  process.exit(1);
}
console.log(line);
