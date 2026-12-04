| Card | Prompt |
| ---- | ------ |
|      |        |

```cardwright
card:
  system: dftq
  card-type: prompt
  language: en
table:
  # The heading at the top of the front — the card's number, as written ("17", "Q2", "Instructions 2").
  heading: Card

  # The prompt — the card's text, markdown.
  description: Prompt
data:
  # Empty boxes to tick off with a pen. A number (`20`), a labelled row (`{ count: 20, label: Arrows }`) or a list of such rows. `group` (default 5) sets how many boxes stand together.
  tracker:

  # The game's or the deck's name, centred on the back. Without one the back is white.
  game-name:
```
