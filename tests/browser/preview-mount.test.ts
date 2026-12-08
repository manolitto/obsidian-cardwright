import { afterEach, describe, expect, it } from "vitest";
import type { PaperBackground } from "../../src/definitions/deck-settings";
import { collectDiagnostics } from "../../src/definitions/diagnostics";
import { layoutCard, type LaidOutCard } from "../../src/layout/engine";
import { hoistedFonts } from "../../src/layout/host";
import type { RenderedCard } from "../../src/render/renderer";
import type { LoadedSystem } from "../../src/systems/loader";
import {
  mountPreview,
  previewFaces,
  type PreviewItem,
  type PreviewMount,
} from "../../src/ui/preview-mount";
import { loadedSystem } from "../helpers/render";
import { listFixtures, renderFixture } from "./helpers/fixtures";

/**
 * The preview mount: settled faces in a shadow root at a display height,
 * their geometry as the reader sees it, their fonts loaded once.
 */

const PX_PER_MM = 96 / 25.4;

const fixture = (system: string, name: string) => {
  const found = listFixtures().find((f) => f.system === system && f.name === name);
  if (!found) throw new Error(`no fixture ${system}/${name}`);
  return found;
};

async function laidOut(
  system: string,
  name: string
): Promise<{ system: LoadedSystem; cards: RenderedCard[]; first: LaidOutCard }> {
  const loaded = await loadedSystem(system);
  const cards = await renderFixture(fixture(system, name));
  const diagnostics = collectDiagnostics();
  const first = await layoutCard(cards[0]!, loaded, document, diagnostics);
  expect(diagnostics.messages).toEqual([]);
  return { system: loaded, cards, first };
}

let host: HTMLElement | undefined;
let mount: PreviewMount | undefined;
afterEach(() => {
  mount?.remove();
  host?.remove();
  mount = host = undefined;
});

function mountAt(
  system: LoadedSystem,
  card: RenderedCard,
  faces: PreviewItem[],
  height: number,
  stylesheet: string,
  paperBackground: PaperBackground = "textured"
): PreviewMount {
  host = document.createElement("div");
  document.body.append(host);
  mount = mountPreview(
    host,
    system.id,
    stylesheet,
    faces,
    card.settings.cardSize!,
    height,
    paperBackground
  );
  return mount;
}

describe("mountPreview", () => {
  it("shows a poker card at the display height, as wide as its ratio says", async () => {
    const { system, cards, first } = await laidOut("dragonbane", "Fischspeer");
    const faces = previewFaces(first);
    expect(faces).toHaveLength(2);
    const stylesheet = await system.stylesheet(cards[0]!.cardTypeId);
    const { root } = mountAt(system, cards[0]!, faces, 350, stylesheet);

    const boxes = root.querySelectorAll<HTMLElement>(".cs-preview-face");
    expect(boxes).toHaveLength(2);
    const box = boxes[0]!.getBoundingClientRect();
    expect(box.height).toBeCloseTo(350, 0);
    expect(box.width).toBeCloseTo((350 * 63) / 88, 0);

    // The face itself lays out at card size and is scaled into the box.
    const face = root.querySelector<HTMLElement>(".card-root")!;
    expect(face.offsetHeight).toBeCloseTo(88 * PX_PER_MM, 0);
    expect(face.getBoundingClientRect().height).toBeCloseTo(350, 0);
  });

  it("sets the title in the system's font, hoisted once for the document", async () => {
    const { system, cards, first } = await laidOut("dragonbane", "Fischspeer");
    const stylesheet = await system.stylesheet(cards[0]!.cardTypeId);
    mountAt(system, cards[0]!, previewFaces(first), 300, stylesheet).remove();
    const { root } = mountAt(system, cards[0]!, previewFaces(first), 300, stylesheet);

    const title = root.querySelector<HTMLElement>(".card-title")!;
    const family = getComputedStyle(title).fontFamily.split(",")[0]!.replace(/["']/g, "");
    expect(family).toBe("Colus");
    await document.fonts.ready;
    expect(document.fonts.check(`12px "${family}"`)).toBe(true);

    const cardRules = root.adoptedStyleSheets.flatMap((sheet) =>
      Array.from(sheet.cssRules)
    );
    expect(cardRules.length).toBeGreaterThan(0);
    expect(cardRules.some((rule) => rule instanceof CSSFontFaceRule)).toBe(false);
    const fonts = hoistedFonts(document, "dragonbane");
    expect(fonts).toBeDefined();
    expect(document.adoptedStyleSheets.filter((sheet) => sheet === fonts)).toHaveLength(
      1
    );
  });

  it("drops a design's texture on plain paper, and keeps it on textured", async () => {
    const { system, cards, first } = await laidOut("dragonbane", "Fischspeer");
    const stylesheet = await system.stylesheet(cards[0]!.cardTypeId);
    const faces = previewFaces(first, "front");
    const background = (root: ShadowRoot) =>
      getComputedStyle(root.querySelector<HTMLElement>(".card-root")!).backgroundImage;

    const textured = mountAt(system, cards[0]!, faces, 300, stylesheet, "textured");
    expect(textured.root.querySelector(".cs-paper-plain")).toBeNull();
    expect(background(textured.root)).toContain("url(");
    textured.remove();

    const plain = mountAt(system, cards[0]!, faces, 300, stylesheet, "plain");
    expect(plain.root.querySelector(".cs-preview-faces.cs-paper-plain")).not.toBeNull();
    expect(background(plain.root)).toBe("none");
  });

  it("mounts one of a table note's cards", async () => {
    const { system, cards, first } = await laidOut("dragonbane", "Fischfang");
    expect(cards.length).toBeGreaterThan(1);
    const stylesheet = await system.stylesheet(cards[0]!.cardTypeId);
    const { root } = mountAt(system, cards[0]!, previewFaces(first), 300, stylesheet);
    expect(root.querySelectorAll(".card-root.card-front")).toHaveLength(1);
  });

  it("shows a fold as one piece: its panels edge to edge, the back below the front", async () => {
    const { system, cards, first } = await laidOut("dragonbane", "Fischspeer");
    const stylesheet = await system.stylesheet(cards[0]!.cardTypeId);
    const [front, back] = previewFaces(first) as string[];
    const folding: LaidOutCard = {
      ...first,
      settings: { fold: "strip", hinge: { gap: 2, color: "#d9c5a8" } },
      cards: [
        { front: front!, back: back! },
        { front: front!, back: back! },
      ],
    };
    const { root } = mountAt(system, cards[0]!, previewFaces(folding), 300, stylesheet);

    const sides = root.querySelectorAll<HTMLElement>(".cs-preview-fold-side");
    expect(sides).toHaveLength(2);
    const [a, hinge, b] = Array.from(sides[0]!.children).map((el) =>
      el.getBoundingClientRect()
    );
    // 2 mm of hinge at the faces' scale, flush against both panels.
    const scale = 300 / (88 * PX_PER_MM);
    expect(hinge!.width).toBeCloseTo(2 * PX_PER_MM * scale, 1);
    expect(hinge!.left).toBeCloseTo(a!.right, 1);
    expect(b!.left).toBeCloseTo(hinge!.right, 1);
    expect(sides[1]!.getBoundingClientRect().top).toBeGreaterThan(a!.bottom);
  });
});

describe("previewFaces", () => {
  it("keeps the side the card asks for", async () => {
    const { first } = await laidOut("dragonbane", "Fischspeer");
    expect(previewFaces(first, "both")).toHaveLength(2);
    expect(previewFaces(first, "front")).toHaveLength(1);
    expect(previewFaces(first, "front")[0]).toMatch(/card-front/);
    expect(previewFaces(first, "back")).toHaveLength(1);
    expect(previewFaces(first, "back")[0]).toMatch(/card-back/);
  });

  it("lists every face of a card that spilled, in print order", () => {
    const card: LaidOutCard = {
      name: "x",
      cardTypeId: "t",
      settings: {},
      cards: [
        { front: "f1", back: "b1" },
        { front: "f2", back: "b2" },
      ],
      clipped: false,
    };
    expect(previewFaces(card)).toEqual(["f1", "b1", "f2", "b2"]);
    expect(previewFaces(card, "front")).toEqual(["f1", "f2"]);
  });

  it("shows a folding card as its pieces, each side read left to right", () => {
    const card = (fold: "strip" | "cover", count: number): LaidOutCard => ({
      name: "x",
      cardTypeId: "t",
      settings: { fold },
      cards: Array.from({ length: count }, (_, i) => ({
        front: `${2 * i + 1}`,
        back: `${2 * i + 2}`,
      })),
      clipped: false,
    });
    // A wide card of columns: 1 | 2 on the front, 3 | 4 turned over.
    expect(previewFaces(card("strip", 2))).toEqual([
      { front: ["1", "2"], back: ["3", "4"], hinges: [0], color: "#ffffff" },
    ]);
    expect(previewFaces(card("strip", 3))).toEqual([
      { front: ["1", "2", "3"], back: ["4", "5", "6"], hinges: [0, 0], color: "#ffffff" },
    ]);
    // A greeting card: 4 | 1 outside, 2 | 3 inside.
    expect(previewFaces(card("cover", 2))).toEqual([
      { front: ["4", "1"], back: ["2", "3"], hinges: [0], color: "#ffffff" },
    ]);
    // Fronts only: the faces keep their places, the backs' places stay blank — as printed.
    expect(previewFaces(card("strip", 2), "front")).toEqual([
      { front: ["1", undefined], back: ["3", undefined], hinges: [0], color: "#ffffff" },
    ]);
    // A card that fits one face is a card, whatever its fold.
    expect(previewFaces(card("strip", 1))).toEqual(["1", "2"]);
  });
});
