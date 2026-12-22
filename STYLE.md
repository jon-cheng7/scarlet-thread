# Style guide

How Scarlet Thread looks. The tokens live in `src/client/style.css`; this is what they mean and when to use them. The rules for how it behaves are in [UX.md](UX.md).

The feel: a quiet study desk. Warm stone paper, charcoal ink, hairlines, and one colour, scarlet, kept for what matters. Nothing shouts, nothing is sharp, and nothing moves without a reason.

## Colour

The palette is five stones: `#474143`, `#a69e9d`, `#e7e2da`, `#f6f1e7` and `#e7e8e7`. Every other colour is mixed from them, except scarlet, the historicity colours and the two merged timelines' colours.

| Token | Light | Dark | For |
|---|---|---|---|
| `--st-paper` | `#e7e2da` | `#2b2729` | the page and the timeline behind everything |
| `--st-surface` | `#f6f1e7` | `#474143` | raised things: menus, the panels, and the picked event's card on the timeline |
| `--st-card-title` | `#474143` | `#e0524a` | the picked event's title |
| `--st-ink` | `#474143` | `#e7e2da` | body text and marks |
| `--st-ink-soft` | `#625b5d` | `#a69e9d` | secondary text: dates, labels, captions |
| `--st-rule` | `#a69e9d` | 45% `#a69e9d` | hairlines, borders, the axis |
| `--st-scarlet` | `#a3201f` | `#e0524a` | threads, the picked event, keyboard focus |
| `--st-first` | `#2a5a80` | `#86b9de` | one of two merged timelines, the earlier in the menu |
| `--st-second` | `#7d5414` | `#dcae5c` | the other |
| `--st-hover` | 3.5% ink | 3.5% ink | the faint wash under the pointer |

- **Scarlet is rare.** It marks a thread, the picked event, a lens's milestones, a followed story thread, or focus, and nothing else. It's never a button fill, a heading, or decoration. If two things on screen are scarlet, ask whether one of them should be.
- **Historicity colours** (`--st-h-*`) go only on historicity chips and dots, and on the date's agreement chip, which borrows three of them (broadly accepted green, conventional ochre, disputed amber). Never on anything else. They run from green (established) to amber (disputed), with grey-violet for undetermined and grey for N/A. Each chip has its word next to it, so the colour is never the only signal.
- **Merged colours** (`--st-first`, `--st-second`) go only on two timelines merged on one line and the control that names them. Blue and ochre stay apart for the colour-blind too.
- **Text contrast** meets WCAG AA: 4.5:1 for body text, 3:1 for text 18px or larger. `#a69e9d` is too faint for text on paper, so it's used only for rules.
- **Dark mode** follows the system setting until it's switched in the toolbar. Each dark value is its own choice, checked against the dark paper, not a flipped light value.

## Type

Two faces. Newsreader (serif) is for reading: titles, descriptions, anything with meaning. Inter (sans) is for working: controls, labels, dates, the axis.

Eleven styles, each a token in `style.css`. The timeline's canvas uses the same sizes.

| Token | Face | Size / weight | For |
|---|---|---|---|
| `--st-feature` | Newsreader | 27 / 500 | the panel's title, the one thing it's about |
| `--st-backdrop` | Newsreader | 30–105, with the screen / 500 | the site's title, faint behind everything |
| `--st-display` | Newsreader | 22 / 500 | sections of the books view, what the site's title means |
| `--st-heading` | Newsreader | 17 / 500 | the toolbar's sentence, the picked event's card, pane titles, passage references |
| `--st-reading` | Newsreader | 17 / 400, line height 1.55 | descriptions, passage text |
| `--st-name` | Newsreader | 15 / 400 (event labels: 17 / 700 for the very biggest turns, rank 0; 15 / 600 a step softer for the most important, rank 1; 13 / 400 in soft ink for the rest) | event labels, book names, notes in italic |
| `--st-body` | Inter | 13 / 400, line height 1.55 | panel text, inputs, dropdowns, lists |
| `--st-control` | Inter | 13 / 500 | buttons |
| `--st-meta` | Inter | 12 / 400 (500 for "14 more" and "Read more") | dates, hints, status |
| `--st-label` | Inter | 11 / 500, uppercase, 0.1em apart | section labels, picker labels, collection titles, verse numbers |
| axis | Inter | 11 / 400 | the years on the timeline |

- Newsreader names things and is for reading. Inter is for working: controls, dates, labels.
- Use only these. A new size needs a new role, added here first.
- Weights are 400, 500 or 600, and nothing else.
- Reading text runs no wider than about 65 characters.
- Use tabular figures (`font-variant-numeric: tabular-nums`) wherever numbers line up or change: years, the axis, counts.
- Sentence case everywhere: "The big picture", not "The Big Picture". Entry titles keep their own capitals.

## Space

A 4px grid. Spacing comes from this scale: **4, 8, 12, 16, 24, 32, 48**.

- 4–8 between things that belong together (a label and its value).
- 12–16 inside a control or card, and between rows.
- 24–32 between sections.
- Screen-edge inset is 16, or 12 on a phone.

## Shape

No sharp corners. Every box has a radius, scaled to its size.

| Token | Radius | For |
|---|---|---|
| `--st-round-s` | 6px | chips, small tags, inputs inside a bar |
| `--st-round-m` | 10px | buttons, inputs, menus, tooltips |
| `--st-round-l` | 16px | the panel, sheets, dialogs, cards |
| `--st-round-full` | 999px | pills, toggles, round icon buttons |

- Nested boxes step down: an inner corner is the outer radius minus the padding between them, so the curves run parallel.
- A panel that touches a screen edge is rounded only on its free corners.
- Lines and marks have round caps and joins.

## Depth

Depth is shown with surface colour first, then with a soft shadow. Never with a hard border alone.

| Token | Shadow | For |
|---|---|---|
| `--st-lift-1` | `0 1px 2px` at 6% ink | buttons, chips resting on paper |
| `--st-lift-2` | `0 4px 12px` at 8% ink | menus, tooltips, popovers |
| `--st-lift-3` | `0 12px 32px` at 12% ink | the panel, sheets, dialogs |

In dark mode, shadows are deeper (20–35% black) and a raised surface is also a step lighter.

## Motion

Things move to explain what changed: where something came from, and where it went. Motion is quick and soft, and never in the way.

| Token | Time | For |
|---|---|---|
| `--st-quick` | 120ms | hover, press, colour and opacity changes |
| `--st-calm` | 220ms | things opening and closing: menus, folds, chips |
| `--st-slow` | 360ms | large moves: the panel, sheets, the timeline gliding |

| Token | Curve | For |
|---|---|---|
| `--st-ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | anything entering or settling |
| `--st-ease-in` | `cubic-bezier(0.55, 0, 1, 0.45)` | anything leaving |
| `--st-ease` | `cubic-bezier(0.65, 0, 0.35, 1)` | anything moving from one place to another |

- Things enter with ease-out and leave with ease-in. Exits are about two-thirds the length of entrances.
- Animate only `transform` and `opacity` (and colour). Never width, height, top or left: they stutter.
- Something that opens grows from where it was opened: a menu from its button, the panel from its side.
- Nothing bounces or overshoots. Springs, if any, are critically damped.
- Under `prefers-reduced-motion`, moves and scales become short fades, and the timeline jumps instead of gliding.

## Icons and marks

- Icons are line icons, 1.5px stroke, round caps, sized 16 or 20. One set throughout.
- Event dots are round; a collection is a ringed dot, its label on a small stack of cards. Bands and brackets have rounded ends. Solid along the line is time that passed; dots above it, capped, are doubt about the date.
- The × to close, ↗ for a link out, and … for "more" are the only text glyphs used as icons.

## Words

The UI speaks plainly and warmly, in British spelling: colour, centre, behaviour.

- Short labels, verbs first: "Show less", "Zoom to fit".
- No filler captions. A subtitle stays only if it says something the title doesn't.
- No exclamation marks, no jargon, and no "Click here".
- Empty states say what's missing and what to do: "Nothing here yet. Zoom out to see more."
