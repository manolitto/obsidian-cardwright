/**
 * Obsidian extends every window's `Node` with `createEl` / `createDiv` /
 * `createSpan` and defines a global `createEl`; the plugin's DOM code uses
 * them. The browser tests run in plain Chromium, so this setup file
 * provides the part of them the plugin calls: a tag, and `cls`, `text` and
 * `attr` from the options.
 */

interface ElementInfo {
  cls?: string | string[];
  text?: string;
  attr?: Record<string, string | number | boolean | null>;
}

function applyInfo(el: HTMLElement, info: ElementInfo | string | undefined): void {
  if (info === undefined) return;
  if (typeof info === "string") {
    el.className = info;
    return;
  }
  if (info.cls !== undefined)
    el.className = Array.isArray(info.cls) ? info.cls.join(" ") : info.cls;
  if (info.text !== undefined) el.textContent = info.text;
  for (const [name, value] of Object.entries(info.attr ?? {})) {
    if (value === null || value === false) el.removeAttribute(name);
    else el.setAttribute(name, value === true ? "" : String(value));
  }
}

function createEl(
  this: Node | void,
  tag: string,
  info?: ElementInfo | string
): HTMLElement {
  const parent = this instanceof Node ? this : undefined;
  const doc = parent ? (parent.ownerDocument ?? (parent as Document)) : document;
  const el = doc.createElement(tag);
  applyInfo(el, info);
  parent?.appendChild(el);
  return el;
}

function createDiv(this: Node | void, info?: ElementInfo | string): HTMLElement {
  return createEl.call(this, "div", info);
}

function createSpan(this: Node | void, info?: ElementInfo | string): HTMLElement {
  return createEl.call(this, "span", info);
}

Object.assign(globalThis, {
  createEl: (tag: string, info?: ElementInfo | string) =>
    createEl.call(undefined, tag, info),
  createDiv: (info?: ElementInfo | string) => createDiv.call(undefined, info),
  createSpan: (info?: ElementInfo | string) => createSpan.call(undefined, info),
});
Object.assign(Node.prototype, { createEl, createDiv, createSpan });

export {};
