# Mire Drake

A creature kept the way the Fantasy Statblocks plugin's Basic 5e layout
writes it: the six scores as one `stats` list, the saving throws and the
skills as lists of `{ name: bonus }`, the type's tags under `subtype`,
the hit dice beside the hit points, a spellcasting list and the
legendary preamble on keys of their own. The card block only names the
card. Invented for this deck — no creature of any published bestiary.

```statblock
layout: Basic 5e Layout
name: Mire Drake
size: Large
type: dragon
subtype: swampborn
alignment: neutral evil
ac: 16
hp: 95
hit_dice: 10d10 + 40
speed: 30 ft., swim 40 ft.
stats: [19, 12, 18, 10, 13, 9]
saves:
  - dexterity: 4
  - constitution: 7
skillsaves:
  - perception: 4
  - stealth: 4
damage_immunities: poison
condition_immunities: poisoned
senses: darkvision 60 ft., passive Perception 14
languages: Draconic
cr: 6
traits:
  - name: Amphibious
    desc: The drake can breathe air and water.
spells:
  - "The drake's innate spellcasting ability is Charisma (spell save DC 12). It can cast:"
  - "At will: fog cloud"
  - "1/day: stinking cloud"
actions:
  - name: Bite
    desc: "*Melee Weapon Attack:* +7 to hit, reach 10 ft., one target. *Hit:* 15 (2d10 + 4) piercing damage."
legendary_description: The drake can take 2 legendary actions, choosing from the options below.
legendary_actions:
  - name: Tail Slap
    desc: The drake makes one bite attack.
```

```cardwright
card:
  system: 5e_2014
  card-type: creature
  language: en
```
