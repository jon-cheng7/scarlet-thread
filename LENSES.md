# Lenses

A design for building the timeline from the bottom up: single events first, then the groupings made from them, then the lenses that tell a story with both. Builds on [BRANCHES.md](BRANCHES.md) and [TAGGING.md](TAGGING.md).

## The idea

Every point on screen at once is too much to take in, so the timeline groups. But which groups there are, how they nest, and which events stand out are all a point of view. Starting from big periods and breaking them down made nearly everything a grouping, with that point of view baked into the data. So the data is built in three layers, each resting on the one below:

1. **Events**: single things that happened, shared by every lens.
2. **Groupings**: reigns, campaigns, eras, each written once, made from events.
3. **Lenses**: each picks groupings and events to tell one story.

## Events

`data/mine/events.json` holds single events only: one thing that happened, at one time, complete on its own. "Saul is anointed king", "Solomon dedicates the Temple", "Sennacherib besieges Lachish". Not "the reign of David".

An event says nothing about what it belongs to: no `partOf`, no `collection`. It carries what's true of it whatever the view: its dates under each answer, passages, historicity, evidence, write-up, and covenantal tags.

## Groupings

`data/mine/groups.json` holds every grouping, each written once with the same write-up an event has: title, description, passages, historicity, evidence, basis, significance, note, sources. The Divided Monarchy, King David, the Persian Period.

- **Its span comes from its events** by default, first to last, under the chosen answers, so it moves with them. One whose edges aren't events, like the Persian Period from Cyrus taking Babylon, gives dates of its own.
- **It doesn't say what it holds, or what holds it.** Both depend on the lens.
- **Branches** stay in `branches.json`: a second line on the same years, like Northern Israel beside Judah, is a fact about the kingdoms, not a view of them.

## Lenses

A lens tells one story with the shared events and groupings. Each is a file in `data/mine/lenses/`:

- `story`: one or two sentences on what it tells;
- `tree`: the groupings it uses, nested as it wants them, each listing the events it holds. King David can sit inside the United Monarchy in one lens and stand alone in another;
- `loose`: events kept on their own, never folded, even inside a grouping that holds them. They're its headline moments;
- `hide`: events it leaves out;
- `stress`: groupings and events it puts forward, kept labelled longest as it zooms out, whatever their importance;
- `flags`: its milestones, each flying from an event.

An event the lens's tree doesn't place, and doesn't hide, shows on its own.

**Membership is named.** A grouping in a lens lists its events by id, and its groupings by nesting. It's exact, and it suits building up: write the events, then gather them.

**By years, as a shorthand.** A grouping may instead take every event in its years that no grouping within it holds, to save listing every event in a long era. An event starting in a year one grouping ends and the next begins goes by the text: to the later one if its passages start at or after the later one's first passage, otherwise to the earlier. So the Fall of Jerusalem (2 Kgs 24:18) closes the Divided Monarchy rather than opening the Exile (2 Kgs 25:8).

**Overlap** within a lens is allowed. Groupings side by side in time that don't hold each other take lanes.

**Covenants stay tags.** They pile up rather than follow one another, so `covenantal/*` stays on each event, and a lens tells their story through what it puts forward and its milestones.

The lenses planned so far:

| Lens | Its story |
|---|---|
| Biblical-Historical | the Bible's own eras: out of Egypt, into the land, under judges and kings, into exile and home again. It replaces the `biblical-historical/*` tags. |
| Geopolitical | who held power over the land: Israel's own kingdoms, then the empires, one after another, to Rome |
| Redemptive | God's plan to save, from creation and the fall through the covenants to Christ, the Church and the end. It has few groupings, so its turning points stand alone. It's also a lens over the text, with its sections in the books view. |

## Each half picks its own

Each half of the timeline picks a dataset and a lens, and folds, hides, puts forward and flies milestones by its own lens. The header's Lens picker goes.

- **One dataset, two readings.** The same dataset may show in both halves, each under its own lens. Picking an event in one lights it in the other.
- **A lens names the datasets it fits**, and a half's picker lists only those, and "none".
- **With no lens**, nothing folds, and every event shows.
- **Branches** run on their half as now.

Still open: whether a half draws its groupings as rails along its edge of the line, always in sight, as well as folding them.

## Order of work

1. Write single events, era by era, from Genesis on. `TO-ADD.md` lists ideas, and `data/drafts/archive/` keeps the first round's write-ups to reuse.
2. The build:
   - reads `groups.json` and the lens trees;
   - checks every id a lens names is an event or a grouping, and no event sits in two places in one tree;
   - works out each grouping's span from its events.
3. The client:
   - a lens picker for each half;
   - folding by the half's tree;
   - `loose`, `hide` and `stress`;
   - milestones by lens;
   - a grouping's panel, with its events under Events.
4. Write the groupings each lens needs, from the archive's write-ups where they fit.
5. Remove the Biblical-Historical view from `tags.json`, and its list from `TAGGING.md`. Retire `partOf` and `collection` from events. Update `README.md`, `TAGGING.md` and `BRANCHES.md`.
