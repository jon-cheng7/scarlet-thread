# UI and UX guide

How Scarlet Thread behaves. How it looks is in [STYLE.md](STYLE.md).

The aim: everything feels direct, calm and finished. A person should be able to explore the whole timeline with their hands alone, never wait, never lose their place, and never meet a rough edge.

## Principles

These draw on well-known design principles: Nielsen's usability heuristics, Apple's Human Interface Guidelines, Material Design's motion guidance, and the laws of UX (Fitts, Hick, Doherty, Jakob).

1. **Touch the thing, not a button for it.** If a gesture can do the job, the gesture is the way. Zoom with the wheel or a pinch, pan by dragging, open by clicking the thing itself. A button that duplicates a gesture is clutter (direct manipulation).
2. **Show, then explain.** The timeline is the interface. Panels, labels and help come forward only when asked for, and step back after (progressive disclosure).
3. **Always answer.** Every action gets a visible response within 100ms: a hover wash, a press, a glide starting. Nothing ever just happens with no sign of it (visibility of system status; the Doherty threshold of 400ms is the hard limit).
4. **Never lose the place.** Moves are animated so the eye can follow. What was under the pointer stays under the pointer. Closing something returns to exactly where things were.
5. **Everything undoes.** `Escape` backs out of anything. The browser's back button works. The address keeps the view, so nothing is ever lost (user control and freedom).
6. **Same thing, same way.** One gesture means one thing everywhere. A link always looks like a link; a closable thing always closes the same way (consistency).
7. **Fewer choices, bigger targets.** Keep options few at any moment (Hick's law). Make the common target large and close at hand (Fitts's law).
8. **Familiar first.** Work like a map: wheel and pinch to zoom, drag to pan, double-click to zoom in (Jakob's law).

## Interaction

### Gestures over buttons

| Want | Gesture | Keyboard | Button? |
|---|---|---|---|
| Zoom | wheel or pinch, about the pointer | `+` / `-` | no |
| Pan | drag; trackpad two-finger swipe | arrows, when nothing is picked | no |
| Step to the next event | — | left and right, with an event picked; shut collections count as one | no |
| Along a followed story thread | press a stop | left and right | the stops before and after, in the panel |
| Into or out of a collection | double-click it | down goes in, up comes out | no |
| Zoom into a thing | double-click or double-tap it | `Enter` on it | no |
| Pick an event | click or tap it | `Tab` to it, `Enter` | no |
| Let go | click empty space, `Escape` | `Escape` | the × only, for discoverability |
| Scrub or jump across it all | drag the strip's window, or press anywhere on the strip | — | no |
| See it all | double-click the strip | `0`, `Home` | one quiet "All" control |
| Close the panel | drag it away on a phone, `Escape` | `Escape` | the × |
| Swap, merge or split two timelines | — | `Tab` to it, `Enter` | the control on the background, only with two |
| Show key, main or all events | — | `Tab` to it, `Enter` | the filter on the background |
| Search everything | — | `Ctrl+F` / `Cmd+F`, arrows, `Enter`, `Escape` | a quiet glass in the toolbar; Search in the dock |

- A button stays only when there's no natural gesture for its job, or when hiding it would leave the action undiscoverable. Then it's small and quiet, and the gesture still works.
- Teach a gesture once, gently: a soft hint the first time ("Scroll to zoom"), fading after first use, never shown again.
- Gestures never conflict. Scrolling inside the panel scrolls the panel; it never zooms the timeline behind it.
- Wheel zoom never pans. At the limits it stops softly, with a slight resistance, rather than doing something else.

### States

Every interactive thing has all of these, and each is visibly different:

- **Rest.**
- **Hover:** the faint wash, or a lift of one shadow step. Only on devices with a pointer (`@media (hover: hover)`).
- **Press:** a slight sink, scale 0.97 for 120ms. It responds on press, not on release.
- **Focus:** a 2px scarlet ring, offset 2px, following the element's radius. Shown only for keyboard focus (`:focus-visible`), never for a click.
- **Disabled:** 40% opacity, no hover, and a reason given nearby. Prefer hiding something to disabling it.
- **Busy:** if it takes over 400ms, a quiet progress hint. Under that, nothing, so it doesn't flicker.

### Targets

- At least 44×44px for anything tapped on touch, and 32×32 with a pointer. A small mark can have a larger invisible hit area.
- Events on the timeline are hit by the nearest one within reach, not by exact pixels.
- Nothing important within 16px of a screen edge on a phone, where system gestures live.

## Motion

Motion explains change. The tokens are in STYLE.md.

- **Opening:** the panel slides in from its edge and fades up (`--st-slow`, ease-out). Menus and popovers grow from their trigger, scaling from 0.96 and fading (`--st-calm`).
- **Closing:** the reverse, faster (about two-thirds the time), with ease-in. It's never instant, and never slower than the opening.
- **Folds** ("Read more") expand smoothly to their height, with the text fading in at the bottom edge. Their height is measured and transitioned with a grid-rows or `interpolate-size` method, never a fixed max-height guess.
- **The timeline** moves on a critically damped spring, so every move eases in and out and a new aim mid-move never jolts. Arrows, zooms and jumps glide (settled in about 0.4s); a drag or pinch follows the hand on a stiffer spring (about 0.15s), and a drag let go while moving carries on a little before easing to a stop. The timeline glides to every new view. A glide interrupted by another input carries on from where it is, without a jump. Labels fade in and out as zoom changes; they never pop.
- **Picking an event** opens it up on the timeline: its stem draws up from the dot in scarlet, a ripple spreads from the dot, and the label itself becomes the card: the same line of text moves, grows, thickens and reddens into the title as the card (the panel's surface, a soft shadow) rises behind it and the date settles in beneath. The stem and dot redden with it. Letting go runs the same road back, quicker, until it is the label again exactly. A card always carries on from where it is, so picking quickly back and forth never jumps. Where it sits:
    - It grows away from the line, never towards it: up for events above, down for those below. Its edge nearest the line stays where the label was. The event's own stem stretches with it, keeping its colour, weight and dashes, and hooks into the card at its title, on whichever side the card opens.
    - It keeps clear of everything on the line: 26px above it, for collection titles, and 40px below, for the years and the titles kept beneath them.
    - It stays on screen. With no room right of its stem, it opens to the left instead.
    - It's drawn over everything, collection titles and years included, and clicking it keeps it picked.
- **Undated entries** have no stem. Their labels hover off the line, a hollow dot at their head.
- **Content swapping** (picking another event while the panel is open) cross-fades the panel's contents. The panel itself stays put.
- **Lists** stagger only when they first appear, at 20–30ms per item, capped at about 8 items.
- Motion runs at 60fps or better. If it can't, it's simplified, not kept.
- `prefers-reduced-motion` gets fades only, and the timeline jumps instead of gliding.

## Layout and responsiveness

The app works fully at every width from 320px up, with touch, mouse, trackpad or keyboard alone.

| Width | Layout |
|---|---|
| under 640px (phone) | The timeline is a guided tour: the canvas stepped stop to stop from a bar beneath it, a thumb wheel for how close. Or, as a list, the timeline runs down the page instead, read by scrolling: each dot at its place in time, its label beside it and pushed down where they crowd, squashing only past 600 years, with round years on the line while a swipe to the right is held, and collections open and shut with a tap, and a second timeline has a tab. The panel is a bottom sheet: it rises to half height, drags up to full and down to close. The toolbar becomes a dock along the bottom; see [MOBILE.md](MOBILE.md). |
| 640–1024px (tablet) | The panel is a side sheet over the timeline, about 360px wide. |
| over 1024px (desktop) | The panel sits on the right, about 400px wide, and the timeline keeps clear of it. |

- Sizes are fluid in between, with `clamp()`, not jumps at breakpoints.
- The timeline always fills what the panel leaves. When the panel opens, the picked event slides into the part still visible.
- Respect safe areas (`env(safe-area-inset-*)`) on phones with notches and home bars.
- Text never truncates without a way to read the rest. Labels that don't fit gather into "14 more".
- The canvas redraws crisply at every pixel ratio and on resize, without flashing.

## Accessibility

- Everything works from the keyboard, in a sensible tab order, with focus always visible and never trapped (except inside an open dialog, where `Escape` gets out).
- Everything is labelled for screen readers. The canvas has a text alternative: the picked event and its panel are real, readable HTML.
- Contrast meets WCAG AA. Colour is never the only signal.
- It follows the system's reduced-motion setting, and its light or dark mode until that's switched in the toolbar.
- Zooming the page to 200% leaves everything usable.

## Polish checklist

Before something is finished:

- [ ] No sharp corners; radii follow the scale.
- [ ] Every interactive thing has hover, press, focus and (if it applies) disabled states.
- [ ] It opens and closes with motion, and closing is faster than opening.
- [ ] No layout jumps when content loads, changes or folds.
- [ ] It works on a phone, a tablet and a desktop, by touch and by keyboard.
- [ ] Any button that copies a gesture has been removed, or has a reason to stay.
- [ ] Dark mode checked, not assumed.
- [ ] Reduced motion checked.
- [ ] Text is plain, short and in British spelling.
