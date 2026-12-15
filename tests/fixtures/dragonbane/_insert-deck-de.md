```cardwright-deck
system: dragonbane
card-type: [gear, creature]

# Der Vault-Ordner, dessen Kartennotizen das Deck sind — einer oder eine Liste mehrerer. Standard: der Ordner der Deck-Notiz, außer `notes` nennt die Notizen; "" ist die Vault-Wurzel.
# folder:

# Einzeln genannte Kartennotizen — ein Name, ein Pfad oder ein [[Link]] — neben dem Ordner oder statt seiner; `Notiz#Name` ist eine Karte der Notiz, eine Tabellenzeile über ihren Namen. Zweimal genannt, zweimal gedruckt. Fällt eine genannte Notiz durch einen Filter, wird das gemeldet.
# notes:

# Eine Notiz ohne cardwright-Block druckt je statblock-Block eine Karte dieses Kartentyps, gelesen allein aus diesem Block. Standard: solche Notizen gehören nicht zum Deck.
# fantasy-statblocks:

# Eine Notiz muss jedes dieser Tags tragen.
# include-tags-all:

# Eine Notiz muss mindestens eines dieser Tags tragen.
# include-tags-any:

# Eine Notiz mit einem dieser Tags bleibt draußen.
# exclude-tags-any:

# Eine Notiz mit allen diesen Tags bleibt draußen.
# exclude-tags-all:

# Nur die Karten, die in einer dieser Sprachen gedruckt werden. Standard: jede Karte.
# card-languages:

# Wohin die Exporte gehen, mit einer der beiden Endungen. Standard: neben der Deck-Notiz, unter ihrem Namen.
# output-path:

# Ein Bogen (A3, A4, A5, Letter, Legal), eine Kartengröße (poker, tarot, … — eine Karte je Seite) oder `210 x 297 mm`; ein Preset allein lässt das Deck die Ausrichtung wählen, die mehr Karten fasst.
# paper-size: A4

# Rand um das Kartenraster, in Millimetern. Weicht, wo das Papier zu klein dafür ist; die Karte nie.
# page-margin: 10

# Welche Papierkante beim Duplexdruck die Bindung ist, damit Vorder- und Rückseiten übereinanderliegen: `long-edge` oder `short-edge`.
# duplex-flip: long-edge

# Die Schnittmarken an jeder Kartenecke; die Felder verschmelzen, eines lässt sich allein ändern.
# cut-marks: {enabled: true, length: 3, margin: 0, color: '#aaaaaa', weight: 0.25}

# `textured` druckt die Hintergrundbilder des Systems, `plain` lässt sie weg. Standard: die Plugin-Einstellung.
# paper-background:

# Die Unterordner jedes Ordners einschließen.
# folder-recursive: true

# Kopien je Karte nach Notizname, vor dem eigenen `copies` der Karte: `[{ name: Wolf, copies: 3 }]`.
# card-copies:

# Ein Preset (mini, bridge, poker, tarot, dixit, large) oder `63 x 88 mm`, jeweils optional gefolgt von `landscape`.
# card-size: poker

# Was eine Karte tut, wenn ihr Text bei der kleinsten Schriftgröße nicht passt: `none` schneidet ab, `extra-cards` setzt auf weiteren Karten fort, `back-then-cards` füllt zuerst die Rückseite.
# overflow-mode: none

# Die benannten Arten, die Karte zu setzen; Sache des Designs.
# layouts: [{name: default, front-face-count: any, fallback: true}]

# Wie das gewinnende Layout gewählt wird; Sache des Designs.
# layout-decision: {order: [{metric: printed-cards, direction: minimize}], tie-break: declaration-order}

# Welche Seiten die Karte hat, in der Vorschau und im Deck: `front`, `back` oder `both`.
# side: both

# Höhe der Vorschau in der Notiz, in Pixeln.
# display-height:

# Wie oft die Karte in einem Deck gedruckt wird.
# copies:

# Eine Karte je Wert des Würfelbereichs zwischen `roll-min` und `roll-max` drucken.
# expand-by-roll: false

# Ob eine Notiz, die mehrere Karten füllt, sie nebeneinander in einem Stück druckt, ungeschnitten: `strip` (1, 2 vorne, 3, 4 dahinter — mit `gap` 0 eine Breitkarte in Spalten), `cover` (nach innen gefaltet, Seite 1 als Umschlag), `booklet` (Bögen zu zwei, ineinander) oder `off`. Nie geteilt; breiter als das Papier bricht den Export ab.
# fold: 'off'

# Wo die Karte gefaltet wird, der Streifen zwischen zwei Teilen: `{ gap: 1.5, outer-gap: 2.5, color: '#ffffff', sides: front, cut-out: true }`. `gap` 0 falzt ohne Streifen; `cut-out: true` für eine laminierte Karte. Die Felder verschmelzen, eines lässt sich allein ändern.
# hinge: {gap: 0, color: '#ffffff', sides: front, cut-out: false}

# Die Sprache, in der die Karte gedruckt wird — aus welcher Übersetzungstabelle ihre Beschriftungen kommen.
# language:
```
