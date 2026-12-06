// The manifest as a type, for a checkout where `npm run generate` has not
// run: `scripts/generate-manifest.mjs` writes `bundled-systems.ts` beside
// this file, and where that exists it takes precedence. Without it, a
// type-aware linter would read every use of the manifest as `any`.

import type { BundledSystem } from "../systems/bundled-source";

export type { BundledFile, BundledSystem, RemoteFile } from "../systems/bundled-source";

/** The bundled systems, in listing order. */
export declare const BUNDLED_SYSTEMS: readonly BundledSystem[];
