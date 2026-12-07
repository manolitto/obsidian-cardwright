# Fen Witch

A creature kept the way the Fantasy Statblocks plugin's Pathfinder 2e
Creature Layout writes it: the rarity on a key of its own, skills, saves
and attributes as lists of one-key maps in lower case, the languages on
their own line, abilities in three bands around the defences and a
spellcasting entry with its DC. The card block only names the card.
Invented for this deck.

```statblock
layout: Pathfinder 2e Creature Layout
source: Invented
name: Fen Witch
level: Creature 4
alignment: CE
size: Medium
rarity: Rare
traits:
  - Fey
  - Water
modifier: 11
senses: low-light vision
languages: Aklo, Common
skills:
  - nature: 12
  - stealth: 10
attributes:
  - str: 1
  - dex: 3
  - con: 2
  - int: 1
  - wis: 4
  - cha: 3
abilities_top:
  - name: Marsh Stride
    desc: Difficult terrain from bogs and reeds does not slow the fen witch.
ac: 20
saves:
  - fort: 9
  - ref: 12
  - will: 14
hp: 60
weaknesses: cold iron 5
abilities_mid:
  - name: Sink Away ⬲
    desc: "**Trigger** The fen witch is hit by a melee Strike; **Effect** She sinks into the mud and gains resistance 5 to the triggering damage."
speed: 25 feet, swim 25 feet
attacks:
  - name: __Melee__ ⬻ claw
    bonus: 12
    damage: 2d6+3 slashing
spellcasting:
  - name: Primal Innate Spells
    dc: 21
    bonus: 13
    desc: "**2nd** obscuring mist; **Cantrips (2nd)** tangle vine"
abilities_bot:
  - name: Drowning Song ⬺
    desc: Each creature within 30 feet must succeed at a DC 21 Will save or be slowed 1 for 1 round.
```

```cardwright
card:
  system: pf2e
  card-type: creature
  language: en
```
