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
 * A new element of `doc`. Obsidian's `createEl` helpers live on the
 * prototypes of its own windows; the code that calls this also runs in a
 * deck view's frame and in a plain browser, where they do not exist.
 */
export function newElement<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K
): HTMLElementTagNameMap[K] {
  // eslint-disable-next-line obsidianmd/prefer-create-el -- `doc` may be a document Obsidian's helpers do not extend; see above.
  return doc.createElement(tag);
}

/** A `<style>` element of `doc` holding `css`. */
export function styleElement(doc: Document, css: string): HTMLStyleElement {
  const style = newElement(doc, "style");
  style.textContent = css;
  return style;
}
