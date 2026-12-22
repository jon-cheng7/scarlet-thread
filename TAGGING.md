# Tagging and naming

How entries are named, dated, rated and classified. The sections marked open are not decided.

The tagged views and their places live in `data/mine/tags.json`; a section of the redemptive lens can be tagged too, as an override. `/dev` has a box for each.

## Names

- **Ids** are lowercase words joined by hyphens, made from the title: `israel-in-egypt`. An id is fixed once saved and never reused.
- **Tags** are paths: `view/period`, with a child where a period divides: `archaeological/bronze-age/middle`. Lowercase, hyphenated, no event-specific tags.
- **Labels** are what people read: `redemptive/covenants-and-cycles` shows as Covenants & Cycles.
- **Spelling** is British: colour, honour. The last redemptive section is **Consummation**, never Culmination.
- **Years** count astronomically: `0` is 1 BC, `-1999` is 2000 BC. Shown as BC and AD.
- **Passages** are written as `Gen.12-25`, `John 3:16`, `2 Kings 18` or `Obad 2`.

## Dating

Dates hang on a few separate questions, each toggled on its own (`data/mine/dating.json`). The first answer to each is the default, and together the defaults are **Historical-Critical**: the view most widely held by critical scholars, with some religious concessions; disputed dates marked; uncertainty never shown as known.

| Question | Historical-Critical | Other answers |
| --- | --- | --- |
| Origins (`origins`) | Old Earth | Young Earth |
| Exodus (`exodus`) | Late, c. 1260 BC (1290–1250 BC) | Early, 1446 BC (1 Kgs 6:1) |
| Sojourn (`sojourn`) | 430 years in Egypt (Exod 12:40, Hebrew) | 215 years in Egypt (Greek and Samaritan texts; Gal 3:17) |

- **A date is a year, or counted from something**: `{ "at": -1999 }`, or `{ "from": "birth-of-isaac", "before": 25 }`. `from` is another entry or a question with years, such as `exodus`. A counted date moves with what it counts from.
- **Count wherever the Bible counts.** The patriarchs hang from the Exodus: Israel into Egypt 430 years before it (215 if short), Jacob born 130 years before that, Isaac 60 before Jacob, Abraham reaching Canaan 25 before Isaac.
- **`when`** is the date under the defaults. **`dates`** holds a date for another answer, keyed `question/answer` (`"sojourn/short"`), only where that answer moves it in a way counting can't.
- **Where time begins**: an answer can name the entry time starts with (`"start": "creation"` on Young Earth). Under it the line, the years and the view all stop there: nothing before creation.
- **Undated under an answer**: leave that answer without a date (no `when`, or no key for it in `dates`). The entry is still reported as undated, but hovers at a rough year so the story keeps its shape: give it one in `near`. Without one, it takes the year of the next dated entry the text reaches. The year is only for placing it, very loosely: Adam and Eve near 150,000 BC, Noah near 3500 BC, Babel near 3100 BC.
- **Plotting date** (`at`): the single year an event is drawn at. Marked `rough` when it is "c.".
- **Month** (`month`, 1 to 12): the month of its year, counted the Bible's way from the Passover month, where the text gives one or the order needs it. The dot sits at that month instead of mid-year, so a run of entries in one year spreads out in order: the Passover in month 1, manna in month 2, Sinai in month 3. Labels still give the year only. Without one, the dot sits mid-year.
- **Proposed setting** (`earliest` to `latest`): the span it could fall in. A counted date carries the range of what it counts from.
- **Disputed date** (`disputed: true`): the date itself is seriously contested. Drawn with a dashed stem and a hollow dot. Any date that hangs on a question is marked disputed by itself. This is about *when*, not *whether*: see historicity.
- **Agreement** (`agreement`): how far scholars agree on the date, shown as a chip beside The date in the panel.
  - **Broadly accepted**: fixed by outside evidence or the text, with little argument.
  - **Conventional**: the standard working date, widely used but approximate, like Solomon's 970–931 BC.
  - **Disputed**: seriously contested, like Saul's 1050 against 1025 BC.

  Left out, it's worked out: disputed if the date is disputed or hangs on a question, conventional if rough, broadly accepted otherwise. Set it only where that's wrong.
- **Dating basis**: a line on why the date is what it is, such as "Conventional reconstruction and shared working date for visualisation, not an established historical date or universal scholarly consensus."

## Historicity

Whether it happened, rated once per event, apart from its dating.

| Rating | Meaning |
| --- | --- |
| Established | Strong independent historical or archaeological evidence |
| Probable | Substantial evidence, although some uncertainty remains |
| Plausible | Consistent with the historical setting but not independently established |
| Disputed | Significant disagreement over whether it happened at all |
| Undetermined | Too little known to say even whether it fits its setting |
| N/A | Historicity doesn't apply: parables, visions, events still to come |

This is not a secular site. The ratings present a faithful, non-heretical reading of the Bible. An event goes below Plausible only where there is serious debate over whether it happened at all (Job as poetry, the flood), not merely because it lacks outside evidence.

Choosing a rating, in order:

1. **N/A** if the question doesn't apply: a parable, a vision, something still to come.
2. **Disputed** if whether it happened at all is seriously argued over: the flood, Babel, Job.
3. **Undetermined** if nobody seriously disputes it, but there is no known setting to check it against. Rare, and mostly Genesis 4–11: Cain and Abel, the line of Seth, Enoch being taken.
4. Otherwise **Plausible**, **Probable** or **Established**, by how much outside evidence there is. From Abraham on, nearly everything is at least Plausible.

So the scale reads one honest step at a time: it fits what can be checked; there's nothing to check it against; it is seriously argued over; or the question doesn't apply.

**Evidence** (`evidence`) says why the rating is what it is: what outside evidence there is, what it confirms and what it doesn't. It shows under the rating. It stays out of the dating basis, which is only about *when*; evidence that fixes a date, like the Merneptah Stele placing Israel in Canaan by 1208 BC, stays in the basis.

## Views and what places them

| View | Placed by | Moves with dating? | Tags typed on entries |
| --- | --- | --- | --- |
| Redemptive | The passages the event cites | No | Only to override, such as a church-age event in Rev 4–18 |
| Covenantal | Tags | No | Yes |
| Biblical-Historical | Where its year falls among the eras | Its drawn span does | No |
| Archaeological | The date, against fixed conventional spans | The event does | No |
| Geopolitical | The date, against the spans of the powers | The event does | No |

- **Biblical-Historical** follows the order of the story, which a change of framework stretches but almost never reorders. Each era names the entry it starts at with `from` in `data/mine/tags.json`, and runs to the next era's start; the last runs to the end of the last entry. So it has no years of its own and moves with the chosen answers, and every entry takes the era its year falls in. Eras are never typed on entries; the build refuses one. An era with no `from` yet isn't drawn. The Church and The Ancient World have eras of their own the same way (`church-history`, `near-eastern`), drawn along the line but not given to entries; one that no entry marks starts at a year, `at`.
- **Archaeological** means *when it happened*: Abraham at c. 2000 BC falls in the Bronze Age. What the text's details reflect (camels, Philistines) belongs to the Literary view, not here. The spans keep their conventional dates under every framework.

## Vocabulary

### Redemptive

- `redemptive/creation`: Creation (Gen 1–2)
- `redemptive/crisis`: Crisis (Gen 3–8)
- `redemptive/covenants-and-cycles`: Covenants & Cycles (Gen 9 – Malachi, and on to Christ)
- `redemptive/christ`: Christ (Matthew – John)
- `redemptive/church`: Church (Acts – Rev 4, and on to the present)
- `redemptive/consummation`: Consummation (Rev 5–22, still to come)

### Covenantal

- `covenantal/noahic`: Noahic Covenant
- `covenantal/abrahamic`: Abrahamic Covenant
- `covenantal/mosaic`: Mosaic Covenant
- `covenantal/davidic`: Davidic Covenant
- `covenantal/new-covenant`: New Covenant

These five for now. Differences between traditions come later as children, not new top-level tags.

### Biblical-Historical

Drawn along the line as eras, a tick where each begins and each named under the years; the one under the pointer is tinted. Those with a start so far: Primeval History from Creation, the Patriarchal Period from the Call of Abram, the Egyptian Sojourn from the Descent into Egypt, Exodus & Wilderness from The Exodus, Conquest & Settlement from Crossing the Jordan, Judges from the Death of Joshua, the United Monarchy from King Saul, the Divided Monarchy from The Kingdom Divides, the Exile from The Fall of Jerusalem, the Restoration from The Return from Exile, the Intertestamental Period from The Silent Years, the Life & Ministry of Christ from the Birth of John the Baptist, and the Apostolic Period from Pentecost, start to end.

- `biblical-historical/primeval`: Primeval History
- `biblical-historical/patriarchal`: Patriarchal Period
- `biblical-historical/egyptian-sojourn`: Egyptian Sojourn
- `biblical-historical/exodus-and-wilderness`: Exodus & Wilderness
- `biblical-historical/conquest-and-settlement`: Conquest & Settlement
- `biblical-historical/judges`: Judges
- `biblical-historical/united-monarchy`: United Monarchy
- `biblical-historical/divided-monarchy`: Divided Monarchy
- `biblical-historical/exile`: Exile
- `biblical-historical/restoration`: Restoration
- `biblical-historical/intertestamental`: Intertestamental Period
- `biblical-historical/life-and-ministry-of-christ`: Life & Ministry of Christ
- `biblical-historical/apostolic`: Apostolic Period

These are narrative classifications; they do not imply independent historical corroboration.

The timeline holds only what happens in the Bible: it ends with the Apostolic Period. Church history after it belongs to a separate church timeline, not here.

### Archaeological

- `archaeological/stone-age`: Stone Age
  - `archaeological/stone-age/paleolithic`: Paleolithic
  - `archaeological/stone-age/mesolithic`: Mesolithic
  - `archaeological/stone-age/epipaleolithic`: Epipaleolithic
  - `archaeological/stone-age/neolithic`: Neolithic
- `archaeological/chalcolithic`: Chalcolithic Age
- `archaeological/bronze-age`: Bronze Age
  - `archaeological/bronze-age/early`: Early Bronze Age
  - `archaeological/bronze-age/middle`: Middle Bronze Age
  - `archaeological/bronze-age/late`: Late Bronze Age
- `archaeological/iron-age`: Iron Age
  - `archaeological/iron-age/i`: Iron Age I
  - `archaeological/iron-age/ii`: Iron Age II
  - `archaeological/iron-age/iii`: Iron Age III (where applicable)
- `archaeological/classical-antiquity`: Classical Antiquity
  - `archaeological/classical-antiquity/persian`: Persian Period
  - `archaeological/classical-antiquity/hellenistic`: Hellenistic Period
  - `archaeological/classical-antiquity/roman`: Roman Period
- `archaeological/late-antiquity`: Late Antiquity

Period boundaries and terms vary by region. Mesolithic and Epipaleolithic are region-dependent terms, not necessarily equivalent. Classical Antiquity is kept as a familiar label, though Persian is not strictly classical. The hierarchy is a practical grouping.

### Geopolitical

Not tags but a list of **powers**, one file of their own (`data/mine/powers.json`), dated by conventional history, the same under every framework.

| Field | Meaning |
| --- | --- |
| `id`, `title` | `ptolemaic-kingdom`, Ptolemaic Kingdom |
| `kind` | `polity` (a state you could be ruled by) or `dynasty` (a ruling family) |
| `from`, `until` | Its span, in years. `rough` where the ends are "c." |
| `of` | For a dynasty: the polity it ruled |
| `after` | The power it took over from, if any |
| `culture` | A plain label for grouping and colour: Egyptian, Mesopotamian, Hellenistic. Can be more than one |

- **Polities** are the bands on the timeline; **dynasties** show inside them when zoomed in.
- **Civilisations** are not entries, only the `culture` label.
- **Political periods** are not entries either. Egypt's Old, Middle and New Kingdoms are polities in their own right, each `after` the last. Eras like the Hellenistic period are already archaeological spans.
- **Events** are placed by their date; nothing is typed on them.

The Ptolemaic Kingdom: a polity, 305–30 BC, `after` Alexander's empire, cultures Egyptian and Hellenistic; the Ptolemaic dynasty is `of` it.

## Classification policy

- Reuse existing tags; never create event-specific ones.
- Use the most specific tag; parents are inherited.
- Allow several tags where they genuinely apply, including transitions.
- Leave a view unclassified when it is irrelevant or unsupported.
- Keep dates, places, people, evidence and uncertainty in their own fields, not tags.
- Add tags deliberately, when existing ones miss a recurring distinction. Prefer a child of an existing tag to a new top-level one.
- Keep aliases for synonyms instead of duplicate tags.
- Redemptive and Covenantal are fairly stable; Biblical-Historical and Archaeological may gain subdivisions.

## Fields, not tags

People, places, a description, historicity and its evidence, dating basis, theological significance, sources, and later composition date, key verse and discussion questions.

- **Description:** what it is, in plain words anyone can follow. It opens the panel.
- **Dating basis:** settles every dispute about the date, and only the date: whether it happened goes in the evidence. The date line only names the answers it hangs on. A work the basis cites can be linked where the text names it, as `[Ray (1986)](https://…)`; it shows as a short inline link. Prophecy, fulfilment and types are threads between two passages, not tags.

## Collections

A collection is an entry that holds others: from Egypt to Canaan, the Judges, David's rise, Elijah and Elisha. Its parts name it in `partOf`. One whose parts aren't written yet says so with `collection: true`, and is drawn as a collection all the same: a line in its own rail with a title once its title fits, and nothing while shut. Its parts show only once it's open, so a short one packed with parts stays one mark to click. It opens only once one of its parts has room to show: while crowded labels would let them all go, it stays shut, its own label kept.

- **Sparingly.** Only for a story known by name, with several parts close together: the Exodus, Joseph, David's rise. Not for a long era whose entries are spread out; that's a period, or left as it is. Two levels deep at most.
- **Usually one thread of the story.** A period can be one too when it gathers the stories told in it, like The Judges, though the Biblical-Historical view also draws it.
- **Hides** (`hides: true`). Once open, it leaves only its parts: no rail, title or span of its own. For one so short its band would only crowd its parts, like the Exodus.
- **Nesting.** A collection can be part of another, as each king sits in the Monarchy. It opens only once the one holding it is open, and a part's panel names only the collection nearest it.
- **One line.** A collection and all its parts sit on the same line: the main line, or one branch (`BRANCHES.md`).
- **Its date:** written where the text gives one, often counted with a length: From Egypt to Canaan is `from` the Exodus, `after` 0, `lasting` 39 (to Moses' death in the fortieth year), so its end moves with its start. Otherwise none, and it runs from its first part to its last. One whose real span is well known and runs past its parts, like Egypt's New Kingdom, is given it, and its line covers both.
- **Importance:** the collection carries the importance it has zoomed out; its parts usually sit a level lower.

## Periods

A period is a stretch of time that holds nothing, marked `period: true`, like the Bondage in Egypt. It needs a date with a length: `from`, `after` and `lasting`, or `at` and `until`. Nothing names it in `partOf`.

- **On the timeline:** its span is always tinted along the line, its stem at the middle. Too short on screen to see, it's a short bar. Once its title fits within its span, it opens into a band and a title like a collection's, and takes a lane beside open collections.
- **When to use one:** for a time the story passes over or sums up, rather than a single happening. A time with stories told in it is a collection.

## Open

- **Intermediate Bronze Age** (also EB IV, c. 2500–2000 BC in the southern Levant): add as `archaeological/bronze-age/intermediate`? Half of Abraham's setting falls in it. Check against a source first.
- **Stone Age order**: list Epipaleolithic and Mesolithic as regional alternatives after Paleolithic.
- **Iron Age III** overlaps the Babylonian and Persian centuries: drop it, or bound it at 586–539 BC.
- **Genre**: handled separately, later.

## Example

Abraham and the Abrahamic Covenant, Genesis 12–25:

```yaml
tags:
  - covenantal/abrahamic
  - biblical-historical/patriarchal
when: c. 2000 BC under every framework
setting: 2200–1800 BC
historicity: Plausible
significance: The election of Abraham and the promise of blessing to all nations.
```

Covenants & Cycles comes from Gen 12–25; the Bronze Age comes from c. 2000 BC.
