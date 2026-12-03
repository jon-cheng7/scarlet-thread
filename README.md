# Scarlet Thread

A visual way through the Bible: when things happened, who was there, and how it all connects. Made for leading fellowship and for personal study.

The timeline comes first. For now it shows only well-attested history (empires, who ruled Judea, and key events) to try the timeline on dates historians agree on; the Bible data joins next.

## Running it

Needs Node 22.18 or later, and pnpm.

```sh
pnpm install
pnpm data     # fetch the sources (first time only) and build public/data/
pnpm dev      # the site, on a local server
pnpm build    # typecheck, build the data, then the site into dist/
```

`pnpm fetch --fresh` downloads the sources again.

## Getting around

The timeline runs along the middle of the screen. Events grow from it on curved stems, above and below, and their labels move aside to keep clear of each other. The years run along the bottom.

- **Choose what shows:** **Above** and **Below** each pick a dataset (History, Bible, My entries, or none).
- **Zoom:** the mouse wheel or a trackpad pinch, about the pointer; `+` and `-`; double-click to zoom in (shift to zoom out).
- **Pan:** drag in any direction, scroll with a trackpad, shift and the wheel, or the arrow keys (up and down move between the slots).
- **Pick an event:** click it to show its dates and its range on the line; `Escape` lets go.
- **See it all:** `0`, `Home`, or **All**.
- The address keeps the span on screen and the choices, so a link opens the same view.

## Data

- **Theographic Bible Metadata** gives the books, events, people and places, with their verses. It's pinned to one commit in `scripts/fetch.ts` and only moved on purpose.
- **The Berean Standard Bible** gives the text.
- **`data/ids.json`** holds our own id for every dataset entry (`abraham`, `exodus-from-egypt`). An id is given once and never changes, so own entries can rely on it.
- **`data/mine/`** holds own entries, written by hand:
  - `events.json`: points on the timeline.
  - `people.json`: people the dataset lacks.
  - `threads.json`: connections between any two things.
  - `overrides.json`: changes to dataset entries, such as a re-dated event. The original is kept.
  - `lenses/`: groupings over time or over the text, one file each.
- **`data/history/`** holds well-attested history from outside the Bible: events (`events.json`) and two lenses, the great empires and who ruled Judea. They take the same shape as own entries, and each has a `cite` link to check it against.
- **`data/drafts/`** holds drafts that aren't built yet. Moving a file into `data/mine/` puts it in.

Verse refs can be written as `Gen.22.1-19`, `John 3:16`, `2 Kings 18` or `Obad 2`.

An own event:

```json
{
    "id": "the-binding-of-isaac",
    "title": "The binding of Isaac",
    "when": { "at": -1870, "earliest": -1895, "latest": -1820 },
    "verses": ["Gen.22.1-19"],
    "people": ["abraham", "isaac"],
    "note": "Somewhere between Isaac's birth and Abraham's death."
}
```

A thread, and an override:

```json
{ "id": "lamb-provided", "from": "Gen.22.8", "to": "John 1:29", "kind": "fulfilment" }
```

```json
{ "set": "mine", "target": "exodus-from-egypt", "changes": { "when": { "at": -1445 } } }
```

Thread kinds: `type`, `fulfilment`, `quotation`, `echo`, `contrast`, `other` (with a `label`).

Years count astronomically, as Theographic does: `0` is 1 BC, `-1445` is 1446 BC.

The build refuses to write anything while `data/mine/` has a problem, and says what and where.

## Credits

- Theographic Bible Metadata by Robert Rouse and contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The data built from it is shared under the same licence.
- The Berean Standard Bible, dedicated to the public domain.
- History dates checked against Wikipedia; each entry links its page.
