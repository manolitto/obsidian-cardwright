import { parse, stringify, type ToStringOptions } from "yaml";

/**
 * YAML text as a value, under the YAML 1.2 core schema: `2024-01-01` stays
 * text, `yes` is a word. A parse error throws, for the caller to report with
 * the file or note it came from; a warning is not printed.
 */
export function readYaml(text: string): unknown {
  return parse(text, { logLevel: "error" }) as unknown;
}

/**
 * A value as YAML text for a person to read and edit: no anchors for a
 * repeated object, no `[ a ]` padding inside a flow collection, single
 * quotes where a string needs quoting. Written under the YAML 1.1 schema, so
 * `'off'`, `'N'` and `'2024-01-01'` are quoted and read back as the same text
 * by any YAML reader, whichever version it follows.
 */
export function writeYaml(value: unknown, options: ToStringOptions = {}): string {
  return stringify(value, {
    aliasDuplicateObjects: false,
    flowCollectionPadding: false,
    singleQuote: true,
    version: "1.1",
    ...options,
  });
}
