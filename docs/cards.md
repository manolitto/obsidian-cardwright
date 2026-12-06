# Cards

A note is a card when it carries a `cardwright` block. The block names the
system and the card type; the card's content comes from the whole note.

````yaml from=tests/fixtures/simple/Rope of Climbing.md
```cardwright
card:
  system: simple
  card-type: simple
data:
  content: "Sixty feet of silk rope that climbs on command."
  game-name: "Chronicles of the Ember Coast"
  card-type-label: "Wondrous Item"
```
````

In reading view the block is replaced by the card — every face, front and
back, at the size it prints. Edit the note and the card follows.

## The block

The block has three top-level keys, and only these:

| Key | Holds |
|---|---|
| `card:` | `system`, `card-type`, and the card's own settings (below) |
| `data:` | property values, `name: value` |
| `table:` | in a table note, which column feeds which property |

`system` is required. `card-type` is required unless the system has exactly
one card type.

A note holds one block. The note is the card: its frontmatter, its
sections and its table belong to the whole note, so a second block would
have nothing of its own to read. A second block shows a notice in place
of a card, and the first reports it. For several cards from one note, use
a table (below) or a roll range; for several cards on one subject, write a
note per card and gather them in a [deck](decks.md).

## Where a property's value comes from

A property is looked up in six places, each winning over the one before:

1. **The note's text.** Everything before the first `##` heading is the
   property `body`; every `##` heading is a property named after it in
   kebab-case — `## Front Side` becomes `front-side`. Code blocks are
   dropped, so the `cardwright` block itself never lands on a card.
2. **A `statblock` block** — the block the
   [Fantasy Statblocks](https://plugins.javalent.com/statblocks) plugin
   renders — key by key. A note that already has one needs nothing copied;
   `Key:: value` lines inside it read as keys too. A note with statblocks
   and no `cardwright` block prints in a deck that names
   `fantasy-statblocks:` — one card per statblock ([Decks](decks.md)).
3. **Inline fields** — `Key:: value` on a line of its own, as
   [Dataview](https://blacksmithgu.github.io/obsidian-dataview/) and
   [Datacore](https://blacksmithgu.github.io/datacore/) read them. The
   key is spelled like a heading, so `Reference::` and `## Reference` name
   one property; the line itself leaves the text, so it never prints on
   the card.
4. **The frontmatter**, key by key.
5. **`data:`** in the block.
6. **A table row**, in a table note (below).

However a key is written, it reads as lowercase with spaces and
underscores as hyphens — `Hit Points:`, `hit_points:` and `hit-points:`
are one key — and each property accepts the aliases its system declares:
`Beschreibung:` and `description:` are the same property in a system that
says so. A property nothing sets falls back to its default; the card's
title falls back to the note's file name.

A key written without a value — `content:` left empty in the block — sets
nothing, so the places before it still count: the note's text shows. To
blank a value on purpose, write it as an empty string, `content: ""`.

A note written for a query plugin, its values as inline fields — the card's
text is the intro with the field lines gone, and the frontmatter's
`category:` wins over the field:

````markdown from=tests/fixtures/simple/Cloak of the Marsh.md
---
game-name: "Chronicles of the Ember Coast"
category: "Cloak"
---
A weathered cloak of reed-grey wool that sheds rain, and mist, and the
notice of anyone who is not looking for its wearer.

**Category**:: Wondrous Item
Reference:: Core Rules, p. 158

```cardwright
card:
  system: simple
  card-type: simple
  language: en
```
````

A note kept for a stat-block plugin needs only the `cardwright` block
beside its statblock; here `data: { name: Nebelkriecher }` prints over
the statblock's own `name:`:

````markdown from=tests/fixtures/pf2e/Nebelkriecher.md
```statblock
layout: Pathfinder 2e Creature Layout
name: Nebelkriecher (Kampagnenbuch)
level: Kreatur 2
````

A note written as prose:

````markdown from=tests/fixtures/dragonbane/Hausregel.md
## Vorderseite

Ein Charakter, der eine **Nacht** ohne Rast verbringt, erhält einen Nachteil auf alle Proben, bis er wieder geschlafen hat.

%% keep-together %%
- Erste Nacht: Nachteil
- Zweite Nacht: zwei Nachteile
%% /keep-together %%

```cardwright
card:
  system: dragonbane
  card-type: generic
data:
  name: Schlafentzug
  Untertitel: Erschöpfung
```
````

Values are Markdown: bold, italic, lists, wikilinks. A line break in the
note is a line break on the card, as Obsidian shows it. Raw HTML prints as
text, except `<br>` and a small inline `<svg>`. Three Obsidian
comments steer how a long text breaks across cards:
`%% card-break %%` starts a new face, `%% keep-together %% … %% /keep-together %%`
holds a region on one face, and `%% keep-with-next %%` /
`%% keep-with-prev %%` bind a block to its neighbour.

## Tables: one card per row

A note with a Markdown table and a `table:` map prints one card per row.
The map names, for each property, the column header that feeds it; a list
of headers folds into a list property. Blank cells set nothing, so the
frontmatter and `data:` still answer for them.

````yaml from=tests/fixtures/dragonbane/Fischfang.md
```cardwright
card:
  system: dragonbane
  card-type: roll-table
table:
  roll: Würfelwurf
  name: Name
  stats: [Voraussetzungen, Rationen]
  description: Beschreibung
data:
  note: "Der Fang dauert einen Tagesabschnitt."
```
````

A card type that says so can also print one card per value of a roll
range: a row `2–3` becomes two cards, `2` and `3`.

## Pictures

A picture is a wikilink to an image in the vault, in whichever property
the system shows one:

```yaml from=tests/fixtures/5e_2014/Cinder-Hound.md
  image: "[[Cinder-Hound.jpg]]"
```

An `![[embed]]` in the note's text is a picture too. The picture travels
inside the exported file, so an HTML export is one self-contained page. A
link that resolves to no image is reported under the card.

## Boxes to tick

Every system has a `tracker` property: a row of empty boxes printed at the
end of the front, to be ticked off with a pen — arrows, charges, uses per
rest. A number is that many boxes:

```yaml
data:
  tracker: 20
```

A mapping gives the row a label, and a list gives several rows:

```yaml
data:
  tracker: { count: 20, label: Arrows }
```

```yaml from=tests/fixtures/simple/Wand of Embers.md
data:
  tracker:
    - { count: 7, label: Charges }
    - { count: 3, label: Per long rest, group: 3 }
```

| Field | |
|---|---|
| `count` | How many boxes, 0 to 100. |
| `label` | Printed before the boxes, or above them when they do not fit beside it. Inline Markdown. |
| `group` | How many boxes stand together before a wider gap; 5 unless set. |

The property also answers to `boxes`, `checkboxes`, `tick-boxes`,
`kästchen`, `kaestchen`, `ankreuzkästchen`, `ankreuzfelder` and
`abstreichen`, and like any property it may come from the frontmatter, an
inline field (`Kästchen:: 12`) or a table column — a cell holds the count.

The boxes are drawn by the stylesheet, so they print in any typeface, in
the colour of the text and at a size a pen can use. They stay together:
when a long text continues on further cards, the boxes go whole to the
end of the last one. Where exactly they sit, and what sets them off from
the text above, is the system's design — the fifth-edition systems put a
rule over them.

## Card settings

Under `card:`, beside `system` and `card-type`, a note may set how it
prints. Each setting is answered by the first layer that has it — the
note, then the deck it is printed in, then the card type, then the system.

| Key | Meaning |
|---|---|
| `card-size` | A preset (`mini`, `bridge`, `poker`, `tarot`, `dixit`, `large`) or `63 x 88 mm`, either followed by `landscape`. A deck's own `card-size` wins over the note's. |
| `overflow-mode` | What happens when the text does not fit at the smallest type size: `none` clips, `extra-cards` continues on further cards, `back-then-cards` fills the back first. |
| `side` | Which faces the card has: `front`, `back` or `both`. |
| `copies` | How many times the card is printed in a deck. |
| `language` | The language the card prints in — which translation table its captions come from. |
| `display-height` | Height of the in-note preview, in pixels. |
| `expand-by-roll` | One card per value of the roll range between `roll-min` and `roll-max`. |
| `fold` | `off` (default), `strip`, `cover` or `booklet`: a note on several cards printed side by side in one piece, uncut — folded, or with no gap a wide card of columns. Never split; a deck may set it for all its cards. See [Folded cards](decks.md#folded-cards). |
| `hinge` | Where the card folds, the strip between two panels: `{ gap, outer-gap, color, sides, cut-out }` — millimetres between panels (0, the default, folds along a crease), a `cover`'s outer hinge, the strip's colour, `front` or `both` sides, and whether the strip is cut out for laminating (default `false`: it stays as the spine). The fields merge across layers. See [Hinges](decks.md#hinges-laminating-or-a-fold-on-plain-paper). |
| `layouts`, `layout-decision` | The named ways a card may be laid out and how the winner is chosen — a design's concern, set by the system. |

Before it prints, every card is laid out: the type is scaled down towards
the system's floor until the text fits, and what still does not fit
follows `overflow-mode`. A card that spilled shows every physical card in
the preview, in print order. A deck can print those cards side by side as
one strip of paper, folded instead of cut apart — see
[Folded cards](decks.md#folded-cards).

## The preview

The block in reading view shows the card as it will print, with its
printed size in millimetres under the faces — the preview is scaled to
the display height, so the faces alone do not say whether this is a
poker card or a tarot card. A table note shows one card at a time with
buttons to step through the rows. What the render had to report — an unknown key, a picture that was not found, text
that was cut at the floor — is listed under the card, once per note.

Two commands write blocks into the open note, at the cursor and after a
blank line, which they add where it is missing: *Insert
empty card block at cursor* puts a block with every property of the
chosen system and card type as a comment, and *Insert sample card block
at cursor* fills them in with sample values — for a card type that is one
row of a table, as a table note with a few rows. Both write in
Obsidian's language when the system has it, else in the system's first
language, and set `language:` to match, so the card's captions are in
the language of its descriptions and samples. A sample that shows a picture
comes with it: the picture is written where Obsidian puts the note's
attachments, unless the vault already has one of that name. A bundled
system's sample pictures are not part of the plugin: they are downloaded
from its GitHub repository at that moment, and without a connection the
block is inserted without its picture. *Show property
reference* opens the same list as a table, with each property's aliases
and description.

A sample card also comes as a note of its own: *Create sample card note*
in the command palette, or *Create a sample card* under *Getting started*
in the plugin's settings, asks for a system and a card type, creates the
note where Obsidian puts new notes, and opens it. A block that names no
system offers the same choice in place of the card, and puts the sample
where the block stands; a deck block that matches no note offers to
create a sample card of its system in its first folder. On a fresh
install, a notice offers the sample once. A right-click offers the same
in two places: *Insert sample card block* (and *Insert empty card
block*) in a note, at the cursor, and *New sample card note* (and *New
empty card note*) on a folder, in that folder.
