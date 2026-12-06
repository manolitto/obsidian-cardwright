---
tags: [bestiary, mire]
hp: 999
---

# Mire creatures

Two creatures of the same encounter, kept in one note. Nothing outside the
blocks reaches a card: not the `hp` in the frontmatter, not this text, not
the field below.

Notes:: For the bog road encounter.

```statblock
layout: Pathfinder 2e Creature Layout
name: Bog Wisp
level: Creature 1
alignment: CN
size: tiny
traits:
  - Air
  - Light
modifier: 7
senses: darkvision
ac: 17
saves:
  - FORT: 4
  - REF: 9
  - WILL: 6
hp: 14
immunities: magic missile
speed: fly 15 m
attacks:
  - name: __Melee__ ⬻ shock
    bonus: 9
    damage: 1d6 electricity
  - name: __Glow__
    desc: The wisp sheds dim light in a 6 m emanation and can dim it at will.
```

## Tactics

The wisp leads travellers off the road and into the hound's reach.

```statblock
layout: Pathfinder 2e Creature Layout
name: Mire Hound
level: Creature 2
size: medium
traits: [Animal]
modifier: 8
senses: scent (imprecise) 9 m
ac: 18
saves:
  - FORT: 9
  - REF: 8
  - WILL: 5
hp: 32
speed: 12 m, swim 6 m
attacks:
  - name: __Melee__ ⬻ jaws
    bonus: 10
    damage: 1d8+3 piercing plus Grab
```
