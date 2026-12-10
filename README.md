# Scarlet Thread

A visual way through the Bible: when things happened, who was there, and how it all connects. Made for leading fellowship and for personal study.

The timeline comes first. For now it shows only what I place by hand in `data/mine/`, dated as I study the passages myself. The Bible dataset is only supplementary (books, people and places to link to); its events stay off the timeline. The history set is kept aside the same way. Everything shown is something I have seen and can defend.

## Running it

Needs Node 22.18 or later, and pnpm.

```sh
pnpm install
pnpm data     # fetch the sources (first time only) and build public/data/ and public/words/
pnpm dev      # the site, on a local server
pnpm build    # typecheck, build the data, then the site into dist/
```

`pnpm run fetch --fresh` downloads the sources again (`pnpm fetch` alone is pnpm's own command).

## Getting around

The timeline runs along the middle of the screen. Events grow from it on curved stems, above and below, and their labels may move forward in time, never back, to keep clear of each other: up to 80px, or 240px in the row nearest the line when nothing nearer is free. Stems never cross: overlapping labels step outwards to the left like a staircase, and events within a few pixels of each other share one stem. Only as many rows as fit on screen get labels. When the labels would reach the top or bottom of the screen, the less important events let go a few at a time as you zoom out, fading away and leaving only their notches: the least important first, and the most crowded of those. They come back the same way as you zoom in. Across 1,500 years or more, the least important (importance 2) stay off however much room there is. Key events (importance 0) and a picked event always stay. Events still packed too close to label become one "14 more", and every event leaves a small notch on the line. The years sit along the line, just beneath it.

- **The title** lies large and faint behind everything, at the bottom left, with what the scarlet thread is to its right.
- **The toolbar** is a sentence saying what's on screen, like "Events of The Bible through the Redemptive lens", its changeable words to turn or open. The timelines and the lens, underlined, open a menu. The view is a wheel, as are the dating answers: the one chosen faces front, with its neighbours curving away above and below. Scroll a wheel, drag it, tap a neighbour, tap the word itself for the next, or use the arrow keys. The first word picks the view, **Events**, **Bible** or **Knowledge**, and the rest of the sentence follows from it. The pieces: `src/client/bar.ts` and `src/client/wheel.ts`.
- **Choose what shows:** up to two timelines. Click their names in the sentence for a menu of all there are. A second joins the sentence with "and"; a third takes the second's place, and the last one can't be taken out. (For now there's only The Bible.) With two, the dating dial's tray also holds their layout, a pair of strands to click: **Split** puts one above the line and one below, and **Together**, the strands braided, runs both along both sides. One alone spreads over both sides.
- **The Bible:** the book in the toolbar opens the reader in either view, where it was last or at Genesis 1, and the book opens and shuts with it. Opened this way, it stays until it's closed, whatever's picked.
- **People and places:** a name in a panel's text with a dotted underline has a card: hover for who or what it is, click for more and every event it's in, and the way back at the top. Only the first mention in each stretch of text is underlined. **Knowledge** in the toolbar opens a page of them all, in story order under their eras or A to Z, each with a line showing where in the story it comes; one opens to a page of its own, with its events to go to on the timeline who it's often alongside, and a map of where they happened: a place's with the others around it, a person's framed to everywhere their events are. Pointing at an event lights up its places, and at a place its events; a hollow dot is one nobody's certain of. The maps are in `src/client/map.ts`, drawn from Natural Earth by `scripts/land.ts`, with corrections to where places are in `data/mine/spots.json`. The cards are in `data/mine/cards.json`; a name two could share is underlined only where the entry is tagged with one of them. The pieces: `src/client/names.ts`, `src/client/prose.ts` and `src/client/lore.ts`.
- **Search the Bible:** the magnifying glass by the reader's pin looks for words in the passage open, lit where they fall, with Enter and the arrows to go from verse to verse. **Whole Bible** lists every verse in it that matches, and a click opens one in its chapter. Several words find them together, or else anywhere in the same verse; a word is found from its start, so "ark" won't find "dark". Escape ends it. The pieces: `src/client/find.ts`.
- **Light or dark:** the sun or moon at the far right of the toolbar, in either view. It follows the system until it's switched, and is kept for next time; switched back to the system's, it follows it again. In `src/client/mode.ts`.
- **Dating:** the small dial at the right of the toolbar, a ring to each question with a bead at its answer, opens a wheel for each question the dates hang on: **Origins** (Old Earth or Young Earth), **Exodus** (late or early) and **Sojourn** (430 or 215 years in Egypt). They start on the Historical-Critical answers. Under Young Earth the timeline starts at creation, with nothing before it. Dates counted from the Exodus move with it, and anything that hangs on a question has a dashed stem and a hollow dot.
- **Spans and uncertainty:** hovering or picking an entry shows how long it lasted as a solid bar along the line. How far off its date could be is a row of dots just above the line with a cap at each end, and in words "sometime between".
- **Undated story:** an entry with no date under the chosen answers, like Adam under Old Earth, isn't left off. It hovers at a rough year, the one in its `near`, so the story keeps its shape: Adam and Eve near 150,000 BC, Noah near 3500 BC, Babel near 3100 BC. One with only a `near` and no date under any answer, like Job's Trials near 2000 BC, always hovers. Without a `near`, it takes the year of the first dated entry the text comes to after it. Those at one year keep the order of the text. It has no stem: its label hovers off the line with a hollow dot at its head, keeping clear of other labels but free to sit over their stems, which fade beneath it, and its date reads simply "Undated", since the year is only for placing it. The pieces: `src/client/story.ts`.
- **Branches:** a second line can run beside the main one on the same years, like Northern Israel beside Judah. It curves out of the main line, at the dot of the entry it starts from, or starts on its own, and curves back in or ends in a fading cap, its title written into a break in its own line just past the split, and the main line's name for that stretch, like Judah, written into the main line the same way. Northern Israel is the first: it splits off at The Kingdom Divides and ends at The Fall of Samaria, with the main line called Judah meanwhile. Like a collection, it shows only its line and title, and its key and most important entries, until it takes a quarter of the screen's width; then the rest appear. It runs on its timeline's own side, a band of the main line's labels between them, and its labels go further out; no main-line label past the band reaches over its years, so the main line thins out there instead. Everything on it is fainter until hovered or picked, and its entries' panels name it under the date. With an entry picked, down and up cross to the line below or above when there's no collection to go into or out of. On a screen too short for one, a branch folds onto the main line, its entries faint among the rest. The design: `BRANCHES.md`.
- **Collections:** an entry others name in `partOf` is a collection, like The Exodus, and so is one marked `collection: true` before its parts are written. Used sparingly: for a story known by name, with several parts close together, or to gather a long run, like Abraham, Israel, The Judges and The Kings, so the timeline reads as a few names until zoomed in. Shut, it's marked out from the entries: a ringed dot, and its label on a small stack of cards with how many it holds. Once its title fits within its span, its band grows along the line, with its title at the left, and fades only once it shrinks to two thirds of that, so a little zoom back and forth doesn't flicker. Until then it stands for its parts, which stay hidden, so a story packed into one spot, like The Exodus, is one mark to click; a long one opens early, and hides little. Once open, its parts thin out by importance like everything else. Collections can sit in collections: each opens only inside an open one, and its title takes over from the one holding it where they meet. Collections and periods on one line that sit side by side in time take lanes, shut or open, so opening never moves one: each gets its own rail, stacked out from the line, and the labels stand further off to make room. One ending in the year the next begins shares a lane with it, unless that year is all of one of them, as with The Exodus between the Bondage and the Wilderness. A picked event lights its own collection in scarlet and those round it in fading shades. Its panel says it's a collection and of how many, over its title, and lists its parts under Events, ahead of the rest, and a part's panel names its collection under Part of. Double-click a collection to zoom in until it opens. It runs from its first part to its last unless it has a date of its own.
- **Story threads:** named paths through entries that belong together, like The Lamb. The Biblical Story comes first: the whole Bible in 29 stops, for anyone new to it. The stitch in the toolbar lists them all, to set off from the first stop; an entry's panel lists the ones it's on under Follow the story, to set off from there. Following one stitches its stops together in scarlet, fades the rest back, and says what each stop adds; left and right, or the panel, go stop to stop. Escape, letting go of the entry, or picking one that isn't a stop leaves it.
- **Periods:** an entry marked `period: true` is a stretch of time that holds nothing. It's tinted along the line, or a short bar when it's too short to see. The editor's checkbox sets it. More in `TAGGING.md`.
- **Eras:** the Biblical-Historical eras run end to end along the line, a tall tick where each begins, and each one's name under the years at its left, kept in sight while it's on screen. The one under the pointer is tinted along the line and its name turns scarlet. Each starts at the entry it names in `data/mine/tags.json`, its tick right on that entry's dot, and runs to the next one's start (one started by a period, like the Intertestamental Period from The Silent Years, matches that period: its start, and its end if no era follows), so it moves with the chosen answers, and every entry takes the era its year falls in, shown in its panel. The editor no longer offers them as tags.
- **Deep time:** before 10,000 BC the line turns dotted and the years compress, each tenfold step back taking the same width, so creation under any chronology fits on one screen.
- **Folds:** from 10,000 BC on, any stretch of more than 5,000 years with nothing in it folds away. Its first and last 500 years keep their room, and the rest shrinks to a short dotted break marked with how many years it holds, like "6,900 years". Its years have no ticks.
- **Zoom:** scrolling, with a mouse wheel or a trackpad, about the pointer, and never sideways; a pinch zooms about the fingers; `+` and `-`; double-click empty space to zoom in (shift to zoom out). There are no zoom buttons; a first visit shows a one-time hint instead.
- **The strip:** zoomed in, the whole timeline shows in small along the top: its eras, a tick for each entry, the milestones in scarlet, and a window over the part on screen. Each era gets room for its name, so the strip isn't to scale. Drag the window to scrub, its edges to zoom, or press anywhere to jump there; double-click to see it all. Fingers scrub and jump only. In `src/client/strip.ts`.
- **Pan:** drag in any direction, or the arrow keys (up and down move between the slots). Every move eases in and out on a spring: a drag follows the hand closely and carries on a little when let go, and the arrows and zooms glide.
- **Milestones:** the lens in the toolbar flies a lens's milestones over the timeline: the very biggest turns, each a dashed scarlet pole up from the line, with a pennant and its title a little way out. They're the lowest of all. One that opens something glows under the pointer, and a click opens it. A written-up milestone opens its own panel, and stays lit while it's open: its story, its place in the whole story with the works that argue it, the entry it flies from, its section of the lens to read, and its sources. One not written up picks its entry, or with none reads its section. Each flies from an entry, so it moves with that entry's date. A pennant and its title never fly lower than their own height, but rise to the lowest height above it that's clear of every label, card, title, branch and other milestone, gliding there as the view changes; only where no height is clear do they stay put and show faintly through what covers them. **Redemptive** flies six: Creation, Crisis, Covenants & Cycles, Christ, Church and Consummation. Pick no lens to take them down.
- **Today:** the line runs to scale up to the present year, where a milestone marked Today always flies, then on as a dotted stretch with no years: what's still to come. A milestone with `yet` instead of an entry, like Consummation, flies out along it, the same distance from Today at every zoom. The view opens on the events, but pans on to Today.
- **Step through events:** with an event picked, the arrow keys move the pick instead. Left and right go to the previous or next event in its row, in time: a shut collection counts as one and is passed over whole, while an open one is followed by its parts. Down goes to a collection's first part, zooming in to open it if it's shut, and up back to its collection. With nothing to go into or out to, down and up cross to the line below or above. Anything off screen glides into view. Let go (`Escape`) and the arrows pan again.
- **Pick an event:** click it and it opens up on the timeline into a card with its date, shows its range on the line, and opens its panel on the right. In order: its title; its date, naming the answers it hangs on ('c. 1220–1213 BC · late Exodus'); what it is, in plain words; the collection it's part of; its historicity, colour-coded, what that means, and the evidence for it; the big picture (for now, where it sits in each view); how far its date is agreed (broadly accepted, conventional or disputed) and why it's dated as it is, folded after a few lines, with cited works linked where the text names them; its passages; and its sources. It slides in and out, and fades its contents when another event is picked. An event with a Scarlet Thread has a small tab on the panel's left edge, carrying the thread's mark: one scarlet thread, looping and running on, tapering a little to its end. Clicking it pops the thread out beside the panel, to its left, and clicking again puts it away; once out, it stays out from event to event until put away. The thread tells where the event sits in the whole story, with a scarlet thread running down beside the words. Any promise of the Messiah it holds is called out at its head, under Messianic. On a phone it sits above the sheet, and goes while the sheet is pulled up tall. Every verse reference, in its Passages and in its text, opens that passage in the thread's place, in the Berean Standard Bible, with its own section headings: just the verses cited, with an offer beneath to read all of their chapter, or chapters, the cited verses faintly washed and scrolled into sight, and the chapters either side at the foot. Its title, or a chapter's name over its text, opens the books to choose from, then the chapters of the one chosen; the title again, or `Escape`, goes back to the passage. Pick out any of its text and **Word for word** offers itself beside it: the Hebrew, Aramaic or Greek under those words, in the English's order, each with how it's said, the English it becomes, what it means, its grammar and its Strong's number, and for Greek a fuller definition folded beneath. The word itself reddens under the pointer, and a click searches the web for its Strong's number. Opened from an entry whose thread is out, it stands to the thread's left; on a phone it takes the thread's place. Drag the bar at its top to move it anywhere, and its bottom right corner to size it; its text stays the same size, and it keeps its place and size for the next passage. Its pin keeps it open while other entries are picked or let go, the thread showing beside it as usual, and `Escape` passes it by; only its × closes it then. On a phone it stays above the sheet. `Escape` or its × closes it, and the thread comes back. The pieces: `src/client/reader.ts`. On a phone the panel is a sheet from the bottom: drag its grip up to grow it, down to close it. `Escape`, the ×, or a click on empty space lets go. The pieces: `src/client/panel.ts`.
- **Open a crowd:** click a "14 more" to zoom in until its events have room for labels.
- **See it all:** `0`, `Home`, or **All** at the end of the overview, which shows with it whenever there's something off screen. A first visit opens on it.
- The address keeps the span on screen and the choices, so a link opens the same view, or the same person's or place's page.
- **Back:** the browser's Back retraces each turn of the page, between Events, Bible and Knowledge or from one card's page to another, to how it was left: scrolled as far, with the same entry picked. Panning, zooming and picking entries don't count as turns. In `src/client/main.ts`.

## The books

The toolbar's first word switches between **Events**, the timeline, **Knowledge**, the people and places, and **Bible**: all 66 books in order, gathered under the sections of a lens over the text, their names in capitals, with each chapter as a small cell. Click a cell to read that chapter in the reader, over the books on the right. A book split between sections, like Genesis, shows its chapters in each. The toolbar picks which lens; for now there's one, **Redemptive** (`data/mine/lenses/redemptive.json`): Creation, Crisis, Covenants & Cycles, Christ, Church and Consummation. Chapters no section covers yet gather under "Not yet placed". The pieces: `src/client/canon.ts`.

## Editing, at `/dev`

With `pnpm dev` running, `/dev` opens the editor for my own entries. It exists only on the dev server: the public build has neither the page nor its save endpoint.

- **The timeline** runs across the top. Click an empty spot to start an entry at that year, or click an entry to edit it.
- **Entries** lists everything in `data/mine/events.json`, by year.
- **The form** takes a title, the year (BC or AD, and whether it's rough), how long it lasted, the earliest and latest it could be, whether the date is disputed, how far it's agreed and why it's what it is, its historicity and the evidence for it, its importance, the passages it cites, its tags, its significance, where it sits in the whole story, the promise of the Messiah it holds, and a note. The id comes from the title and is fixed once saved.
- **Dates under** picks which answer's date the form edits, and the timeline follows. **Date** is either a year, or counted so many years before or after the Exodus or another entry; a counted date moves with what it counts from.
- **Passages** shows the text of every reference as it's typed, to read while placing the date.
- **Saving** writes `data/mine/events.json` and rebuilds the data. If the build finds a problem, such as an id already taken, the file goes back as it was and the problem shows under the form.

The pieces: `dev.html` and `src/client/dev.ts` for the page, and the save endpoint in `vite.config.ts`.

## Data

- **Theographic Bible Metadata** gives the books, events, people and places, with their verses. It's pinned to one commit in `scripts/fetch.ts` and only moved on purpose.
- **The Berean Standard Bible** gives the text, from its plain text, and its section headings, from its USFM download. Its interlinear tables give the Hebrew, Aramaic and Greek under each verse: the fetch keeps only the columns used, and `scripts/build-words.ts` ties each word to the stretch of the verse's English it becomes, a file per chapter in `public/words/`. It also writes what each word means, a hundred Strong's numbers to a file in `public/words/meanings/`, from the STEPBible brief lexicons: Tyndale's short meaning for every word, and the Abbott-Smith definition for Greek. Their Hebrew definitions are left out, as they're abridged BDB from Online Bible, whose permission they need. It runs with `pnpm data`, and only when its sources have changed.
- **`data/ids.json`** holds our own id for every dataset entry (`abraham`, `exodus-from-egypt`). An id is given once and never changes, so own entries can rely on it.
- **`data/mine/`** holds own entries, written by hand:
  - `events.json`: points on the timeline. `when` is the date under the default answers, either a year or counted from another entry or the Exodus; `dates` holds a date for another answer, keyed like `sojourn/short`, only where needed. Either may mark itself `"disputed": true`.
  - `branches.json`: the lines beside the main one, each with an `id`, a `title`, its ends in `from` and `until` (a year, or an entry whose start or end it takes; without them, its own first and last entries), whether it `splits` from the main line and `remerges` into it, and `main`, what the main line is called meanwhile. An entry joins one with `branch`; a collection and its parts are always on one line.
  - `dating.json`: the questions dates hang on and their answers, the Historical-Critical one first. `src/shared/dating.ts` works the dates out; the build checks that every mix of answers dates every entry.
  - `tags.json`: the views typed on entries as tags, and the places in each. The build refuses a tag that isn't here, or an archaeological one, which comes from the date.
  - `people.json`: people the dataset lacks.
  - `cards.json`: what each person or place is, by their id: `is` in a few words, `about` in a few sentences, the `names` the text calls them, `tagged` names others share, and `not`, longer names that are someone else's.
  - `paths.json`: the story threads, each with an `id`, a `title`, what it's `about` in a line, and its `stops` in order: the entry in `at`, and in `says` the one line on what it adds.
  - `threads.json`: connections between any two things.
  - `overrides.json`: changes to dataset entries, such as a re-dated event. The original is kept.
  - `lenses/`: groupings over time or over the text, one file each. A section may leave out both ends while it has no passages or years yet. `flags` lists the lens's milestones for the timeline, each with an `id`, a `title`, and the entry it flies from in `at`, or `yet: true` to fly from the stretch still to come. Its write-up is `description` (its story), `significance` (its part in the whole, citing as `[text](url)`) and `cite`; it needs no historicity or date.
- **`data/drafts/history/`** holds well-attested history from outside the Bible, set aside for now: events (`events.json`) and a lens of the great empires. They take the same shape as own entries, and each has a `cite` link to check it against.
- **`data/drafts/`** holds drafts that aren't built yet. Moving a file into `data/mine/` puts it in.
- **`data/drafts/archive/`** keeps the first round of entries, the Northern Israel branch, Redemptive's milestones and the lens drafts, set aside while the entries are rewritten from single events up. Their write-ups are there to reuse.

`TAGGING.md` sets out how entries are named, dated, rated for historicity and tagged for each view.

`TO-ADD.md` lists events still to add, with their drafts in `data/drafts/events/`.

`STYLE.md` is the style guide: colour, type, space, shape, depth and motion. `UX.md` is the UI and UX guide: gestures over buttons, states, motion, responsive layout, accessibility, and a polish checklist.

Verse refs can be written as `Gen.22.1-19`, `John 3:16`, `2 Kings 18` or `Obad 2`. In an entry's text, every reference names its book, like `(Gen 21:5; 25:26)`, so it can be linked: after a comma or a semicolon the same book carries on, and the build refuses a chapter and verse with no book before it. A blank line starts a new paragraph, and a paragraph whose every line starts with a number and a full stop, like `1. Frogs`, shows as a numbered list.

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
- The maps' coasts, lakes and rivers: [Natural Earth](https://www.naturalearthdata.com), in the public domain.
- The meanings of Hebrew and Greek words: the [STEPBible](https://STEPBible.github.io/STEPBible-Data) brief lexicons, by Tyndale House and STEPBible.org, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), reformatted from html to plain text.
- History dates (set aside for now) checked against Wikipedia; each entry links its page.
