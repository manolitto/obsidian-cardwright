# Cardwright

An [Obsidian](https://obsidian.md) plugin that turns your notes into
print-ready, double-sided card decks — board game components, reference
cards, flash cards, any deck you print.

A note is a card. A folder of notes is a deck. A *system* gives the cards
their look and vocabulary: Cardwright bundles [fourteen](#bundled-systems)
and lets you write your own in the vault.

## Bundled systems

Fourteen card designs ship with the plugin, each with its card types: a
note names the system and the card type, and prints in that design. Each picture is one card of the system, front and back, as it
prints; [Bundled systems](docs/systems.md) shows every card type of every
one, with sizes, languages and the terms each design comes under. A
system is also the thing to copy into the vault and make your own.

| | |
|---|---|
| <img src="docs/images/cards/simple/simple.webp" alt="simple card, front and back" width="420"><br>[**simple**](docs/systems.md#simple) — any game<br>`simple` | <img src="docs/images/cards/dragonbane/gear.webp" alt="dragonbane gear card, front and back" width="420"><br>[**dragonbane**](docs/systems.md#dragonbane) — *Dragonbane*<br>`gear` `creature` `rule` `roll-table` `generic` |
| <img src="docs/images/cards/eiserne-zeit/generic.webp" alt="eiserne-zeit generic card, front and back" width="420"><br>[**eiserne-zeit**](docs/systems.md#eiserne-zeit) — *Eiserne Zeit*<br>`generic` | <img src="docs/images/cards/pf2e/item.webp" alt="pf2e item card, front and back" width="420"><br>[**pf2e**](docs/systems.md#pf2e) — *Pathfinder Second Edition*<br>`creature` `item` `feat` `action` `trap` `generic` |
| <img src="docs/images/cards/mini-d20/bestiary.webp" alt="mini-d20 bestiary card, front and back" width="420"><br>[**mini-d20**](docs/systems.md#mini-d20) — *MINI D20*<br>`archetype` `ability` `heritage` `bestiary` `equipment` `quirk` `cover` `generic` | <img src="docs/images/cards/dcc/occupation.webp" alt="dcc occupation card, front and back" width="420"><br>[**dcc**](docs/systems.md#dcc) — *Dungeon Crawl Classics*<br>`occupation` `equipment` |
| <img src="docs/images/cards/dino-island/location.webp" alt="dino-island location card, front and back" width="420"><br>[**dino-island**](docs/systems.md#dino-island) — *Escape from Dino Island*<br>`location` `taxonomy` `roll-table` | <img src="docs/images/cards/tor2e/npc.webp" alt="tor2e npc card, front and back" width="420"><br>[**tor2e**](docs/systems.md#tor2e) — *The One Ring*, second edition<br>`gear` `npc` |
| <img src="docs/images/cards/sw/item.webp" alt="sw item card, front and back" width="420"><br>[**sw**](docs/systems.md#sw) — *Swords & Wizardry*<br>`item` `monster` | <img src="docs/images/cards/troubleshooters/npc.webp" alt="troubleshooters npc card, front and back" width="420"><br>[**troubleshooters**](docs/systems.md#troubleshooters) — *The Troubleshooters*<br>`npc` `mechanic` `gear` |
| <img src="docs/images/cards/5e_2014/creature.webp" alt="5e_2014 creature card, front and back" width="420"><br>[**5e_2014**](docs/systems.md#5e_2014) — fifth-edition play, 2014 rules (SRD 5.1)<br>`creature` `spell` `item` `generic` | <img src="docs/images/cards/5e_2024/creature.webp" alt="5e_2024 creature card, front and back" width="420"><br>[**5e_2024**](docs/systems.md#5e_2024) — fifth-edition play, 2024 rules (SRD 5.2.1)<br>`creature` `spell` `item` `generic` |
| <img src="docs/images/cards/dftq/prompt.webp" alt="dftq prompt card, front and back" width="420"><br>[**dftq**](docs/systems.md#dftq) — games *Descended from the Queen*<br>`prompt` | <img src="docs/images/cards/daggerheart/domain.webp" alt="daggerheart domain card, front and back" width="420"><br>[**daggerheart**](docs/systems.md#daggerheart) — Daggerheart™ compatible (SRD 1.0)<br>`domain` `ancestry` `community` `subclass` `item` `adversary` `environment` |

## Install

- **From Obsidian**: *Settings → Community plugins → Browse*, search for
  *Cardwright*, install, enable.
- **From a checkout**, for development: link the repository into a vault's
  plugin folder and enable the *Hot Reload* community plugin there.

  ```bash
  ln -s "$(pwd)" /path/to/vault/.obsidian/plugins/cardwright
  ```

Cardwright needs Obsidian 1.13 or newer. The PDF export needs the desktop
app; everything else works on a phone too.

## Sixty seconds

Put a `cardwright` block in a note. This one uses the bundled `simple`
system:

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

In reading view the block shows the card, front and back, as it will
print:

![A card note in reading view, the card's two faces under the text](docs/images/preview.png)

The title is the note's name; everything else is a property the
system knows — `content`, `game-name`, `reference` — written under
`data:`, in the note's frontmatter, as the note's own text and `##`
sections, as [Dataview](https://blacksmithgu.github.io/obsidian-dataview/)-style
inline fields, or in a
[Fantasy Statblocks](https://plugins.javalent.com/statblocks) block a note
already has — a deck can even print notes that hold nothing but such
blocks, one card per block. *Create a sample card* under *Getting started* in the
plugin's settings — or *Create sample card note* in the command palette —
creates a note with every property filled in and opens it; *Insert sample
card block at cursor* writes the same block into the open note, and *Show
property reference* lists them.

To print a folder of such notes, add a deck note beside them — or let
*Create a sample deck* under *Getting started* make a folder of sample
cards with its deck note — for the fifth-edition, Pathfinder and
Daggerheart systems with a creature kept for Fantasy Statblocks among
them:

````yaml from=tests/fixtures/simple/_deck.md
```cardwright-deck
system: simple
```
````

The block shows how many cards it found and three buttons: *Preview*,
*Export PDF*, *Export HTML*. The PDF lands beside the note — fronts and
backs on alternating pages, so a duplex print comes out aligned — and
opens in a new pane.

The sheets come out like this — nine spell, item and feature cards on A4
with cut marks:

![A printed sheet: nine 5E spell, item and feature cards on A4 with cut marks](docs/images/sheet-front.png)

The back of the same sheet, mirrored for duplex printing — the long spell
spilled onto a second card, and both say so:

![The sheet's back page](docs/images/sheet-back.png)

Print the PDF at **100 %** — not *Fit to page*, which most print dialogs
choose by default and which shrinks every card by a few per cent. The
deck leaves the paper's edge clear on its own; see
[Printing](docs/decks.md#printing).

## What is in the box

| | |
|---|---|
| [Cards](docs/cards.md) | The `cardwright` block: card settings, where a card's properties come from, tables that make one card per row, pictures, the preview |
| [Decks](docs/decks.md) | The `cardwright-deck` block: selecting notes or single cards of a note, notes kept for Fantasy Statblocks, sort order, copies, card and paper sizes, cut marks, duplex, folded cards, the two exports, the preview pane and how to print |
| [Settings](docs/settings.md) | The systems list, adding your own, copying a bundled one into the vault, the three preferences |
| [Bundled systems](docs/systems.md) | The fourteen card designs that ship with the plugin, their card types, sizes and languages |
| [Writing a system](docs/authoring/system.md) | A folder with a YAML root document, templates, stylesheets and fonts — starting from a copy of `simple` |

## Network use

Cardwright renders and exports with no network connection: every bundled
system's templates, stylesheets, fonts and images ship inside the plugin.
The one exception is a bundled system's **sample pictures**, the
illustrations of the sample cards. They are downloaded from this
repository on GitHub (`raw.githubusercontent.com`), from the release that
matches the installed version, when a sample card or *Copy
into vault* needs one the vault does not have yet. The request asks for
that file and sends nothing else. There is no other network access, no
telemetry and no account.

## Contributing

**The fourteen bundled systems are a start**, not the catalogue: more
are on the way, and a system does not have to be bundled to be shared.
A system is one folder — a YAML root document, templates, a stylesheet,
fonts — and any vault can run one: unzip the folder into the vault, pick
its root document under *Add a vault system* in the settings, and every
note that names it prints in that design. So a new system, an improved
one or a different take on a game the plugin already covers is yours to
publish the moment it works: zip the folder and put it where others can
download it. That is the easiest way to contribute — no build, no pull
request — though a pull request that bundles it is welcome too;
[Writing a system](docs/authoring/system.md) shows how to start from a
copy of `simple`, and [CONTRIBUTING.md](CONTRIBUTING.md) the rest.

## Licence

MIT for the code. The bundled fonts, icons, images and the games the
systems are drawn for carry their own terms — [NOTICE.md](NOTICE.md)
lists them. Cardwright is an unofficial, fan-made tool, affiliated with
none of the publishers named there.
