```cardwright
card:
  system: mini-d20
  card-type: equipment
  language: en
data:
  # The card's name. Falls back to the file name.
  name: Short Sword

  # Flavour or a short description — an italic line at the foot of the card.
  description: A slender, one-handed blade of forged steel.

  # The card's picture as a wikilink (`[[image.png]]`), embed (`![[image.png]]`) or file name. Sits between the stats and the flavour and takes the room that is left.
  image: '[[Kurzschwert.jpg]]'

  # Empty boxes to tick off with a pen. A number (`20`), a labelled row (`{ count: 20, label: Arrows }`) or a list of such rows. `group` (default 5) sets how many boxes stand together.
  tracker: # no sample

  # Source reference — rulebook page or wikilink, small under the red line at the foot.
  reference: House Rules p. 16

  # The card type's icon, top left and large on the back — a path under the system. Preset.
  icon: assets/icons/knapsack.svg

  # Kind of equipment — Weapon, Armor, General, Magical Artifact, Treasure. Stands under the right icon and picks it.
  equipment-type: Weapon

  # Subtype per the table — Light, Medium, Heavy for armor; the weapon's style for weapons.
  style: Light

  # The weapon's base damage as a number — MINI D20 does not roll damage.
  damage: 3

  # Reach — Close, Medium, Far, or "Close+Medium".
  reach: Close

  # AC modification — the bonus to Armor Class from this armor.
  ac-modifier: # no sample

  # Price in gold pieces, e.g. "15 GP"; "—" if free.
  price: 8 GP

  # The mechanical effect — for general gear and magical artefacts (markdown).
  effect: # no sample

  # Additional notes or conditions.
  notes: Fits under a cloak without drawing an eye.
```
