# Mobile

How Scarlet Thread works on a phone. A phone is not a small desktop: it's held in one hand, read in short bursts, and steered by a thumb. Everything here applies under 640px wide. [UX.md](UX.md) still holds for what isn't said here, and [STYLE.md](STYLE.md) for how things look.

## Principles

1. **One column, one task.** The screen shows one thing at a time: the timeline, the books or the Bank. Anything else rises over it as a sheet and goes away again.
2. **The thumb's reach decides where things go.** The bottom third of the screen is easy to reach, the top is hard. The controls used most live in the dock at the bottom; nothing used often sits at the top.
3. **Scroll, don't pinch.** Up and down is how a phone is read. The timeline runs down the page, and nothing needs two fingers.
4. **Show less, not smaller.** When there isn't room, leave things out or put them behind a tap. Never shrink text or targets to fit.
5. **Say what a control is.** Icons on the dock carry a word beneath. A bare icon is a guess.
6. **Settings are not destinations.** Places to go (the timeline, the books, the Bank) are tabs in the dock. Choices about how they show (timelines, lens, dating, dark mode) wait together in one sheet.

## Layout

From top to bottom:

| Part     | What it is                                                                       |
| -------- | -------------------------------------------------------------------------------- |
| The view | The timeline, the books or the Bank, filling the screen and scrolling on its own |
| Sheets   | The panel, the threads and the options, rising from the bottom over the view     |
| The dock | Always there: Timeline, Threads, Bible, Bank and Options                         |

- **The dock** is 56px tall, plus the home bar's safe area. It sits in the page's flow, so the view ends above it and nothing hides behind it.
- **The toolbar's sentence** is desktop only. On a phone the dock and the options sheet do its work.
- **The title** sits faint behind the view, to the right, clear of the dock.

## Sheets

- A sheet rises from the bottom and covers at most what it needs, up to nine tenths of the screen.
- A scrim dims what's behind it. A tap on the scrim, the ×, or `Escape` puts it away.
- Only one sheet of the dock's is out at a time. Opening another swaps it.
- A sheet scrolls inside itself; the page behind never scrolls with it.
- Its heading names what it holds in plain words: "Follow a story", "Options".

## Touch

- **Targets:** at least 44×44px, and 48px tall for rows in a list. Neighbours keep 8px apart, or share an edge as rows of one list.
- **Edges:** nothing important within 16px of the left or right edge, where the system's back swipe lives.
- **No hover.** Anything shown on hover on desktop is either shown outright or behind a tap.
- **Feedback:** a press shows at once, with the pressed colour, before anything loads or moves.
- **Choices are rows, not wheels.** A list of answers shows all of them as rows to tap, the chosen one marked. Dials and wheels are for a mouse.

## Type and space

- Text is never under 12px, and running text is 15px or more.
- The screen-edge inset is 16px, as STYLE.md says for a phone.
- A row holds a title and at most one line beneath it.
- Long titles wrap; they're never cut short with an ellipsis.

## The screen itself

- Respect the safe areas: `env(safe-area-inset-*)` on anything touching an edge.
- Heights use `dvh`, not `vh`, so the browser's own bars don't cut off the bottom.
- Turning the phone sideways may cross 640px. The layout follows, and what's picked stays picked.
- Motion follows `prefers-reduced-motion`, as everywhere.

## Checklist

- [ ] Everything can be reached with the thumb of the hand holding the phone.
- [ ] Every target is at least 44×44px.
- [ ] Nothing depends on hover or on two fingers.
- [ ] Nothing hides behind the dock, the notch or the home bar.
- [ ] Every sheet can be put away with one tap.
- [ ] It works at 320px wide.
