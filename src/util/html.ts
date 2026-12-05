/**
 * HTML the plugin wrote — a settled card face, the preview's frame — as nodes
 * of `doc`, ready to be appended. Nothing a note says reaches it unescaped:
 * the value pipeline escapes every value before a template places it.
 */
export function parseHtml(doc: Document, html: string): DocumentFragment {
  const Parser = doc.defaultView?.DOMParser ?? DOMParser;
  const parsed = new Parser().parseFromString(html, "text/html");
  const fragment = doc.createDocumentFragment();
  // A leading `<style>` or `<link>` lands in the parsed document's head.
  // Appending adopts the nodes into `doc`.
  fragment.append(
    ...Array.from(parsed.head.childNodes),
    ...Array.from(parsed.body.childNodes)
  );
  return fragment;
}

/** A `<style>` element of `doc` holding `css`. */
export function styleElement(doc: Document, css: string): HTMLStyleElement {
  const style = doc.createElement("style");
  style.textContent = css;
  return style;
}
