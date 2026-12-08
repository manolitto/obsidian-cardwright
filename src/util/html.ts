/**
 * HTML the plugin wrote — a settled card face, the preview's frame — as nodes
 * of `doc`, ready to be appended. Nothing a note says reaches it unescaped:
 * the value pipeline escapes every value before a template places it.
 */
export function parseHtml(doc: Document, html: string): DocumentFragment {
  const Parser = doc.defaultView?.DOMParser ?? DOMParser;
  const parsed = new Parser().parseFromString(html, "text/html");
  const Fragment = doc.defaultView?.DocumentFragment ?? DocumentFragment;
  const fragment = new Fragment();
  // A leading `<style>` or `<link>` lands in the parsed document's head.
  // Appending adopts the nodes into `doc`.
  fragment.append(
    ...Array.from(parsed.head.childNodes),
    ...Array.from(parsed.body.childNodes)
  );
  return fragment;
}

/**
 * Give `target` — a shadow root, or the document itself — one more
 * stylesheet, as a constructed sheet of `target`'s document: the card's
 * cascade in its shadow root, a system's fonts in the document. Returns
 * the sheet, so a caller can add rules to it later.
 */
export function adoptStylesheet(
  target: Document | ShadowRoot,
  css: string
): CSSStyleSheet {
  // A document has no owner document; a shadow root's is the one it lives in.
  const doc = target.ownerDocument ?? (target as Document);
  const Sheet = doc.defaultView?.CSSStyleSheet ?? CSSStyleSheet;
  const sheet = new Sheet();
  sheet.replaceSync(css);
  target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
  return sheet;
}
