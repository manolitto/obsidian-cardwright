```cardwright
card:
  system: daggerheart
  card-type: adversary
  language: en
data:
  # The card's name, shown as the title on the front. Falls back to the note's file name when unset.
  name:

  # The card's text — Markdown; a feature's name in bold, as the cards print it.
  description:

  # Empty boxes to tick off with a pen. A number (`20`), a labelled row (`{ count: 20, label: Arrows }`) or a list of such rows. `group` (default 5) sets how many boxes stand together.
  tracker:

  # The tier, 1 to 4.
  tier:

  # The role — Bruiser, Horde, Leader, Minion, Ranged, Skulk, Social, Solo, Standard or Support; a Horde may add its HP rule in brackets.
  role:

  # The one-line description, in italics under the head.
  blurb:

  # Motives and tactics — a comma-separated list of verbs.
  motives:

  # The Difficulty to hit and to beat.
  difficulty:

  # The damage thresholds, major/severe — "5/9" — or "None".
  thresholds:

  # Hit Points.
  hp:

  # Stress.
  stress:

  # The attack modifier — +2 or -4; a plain 2 prints as +2.
  atk:

  # The standard attack's name — Claws, Daggers.
  attack:

  # The attack's range — Melee, Very Close, Close, Far or Very Far.
  range:

  # The attack's damage — "1d6+2 phy".
  damage:

  # The experience — "Keen Senses +3"; several separated by commas.
  experience:

  # The features as a list of `name` and `desc` — `Pack Tactics – Passive` and its text —, each a paragraph led by its name in bold. Set, it takes the place of the text, and the text becomes the one-line description when `blurb` is not set.
  feats:
```
