# Bog Hag

An adversary kept the way the Fantasy Statblocks plugin's Daggerheart
Adversary layout writes it: the one-line description under
`description`, the motives under `motives_and_tactics`, the features as a
list under `feats`. The card block only names the card. Invented for
this deck.

```statblock
layout: Daggerheart Adversary
name: Bog Hag
tier: 2
type: Support
description: A crooked figure wrapped in reeds, singing to the mist.
motives_and_tactics: Bargain, curse, lure travellers off the path
difficulty: 14
thresholds: 9/17
hp: 5
stress: 4
atk: 1
attack: Rotten Staff
range: Close
damage: 2d6+3 mag
experience: Swamp Lore +3
feats:
  - name: Fog Veil – Passive
    desc: While the hag stands in mist, attacks against her are made with disadvantage.
  - name: Curse of Mud – Action
    desc: Spend a Fear to make a target within Far range Restrained until they succeed at an Agility Roll (14).
```

```cardwright
card:
  system: daggerheart
  card-type: adversary
  language: en
```
