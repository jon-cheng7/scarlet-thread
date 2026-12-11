# Branches

A design for splitting the timeline: one story going two ways at once, on the same scale of years. How it looks follows [STYLE.md](STYLE.md), and how it behaves follows [UX.md](UX.md).

## The idea

The timeline has one **main line**: the thread the story follows. A **branch** is a second line that runs beside it for a while, on the same years, so a stretch of time can be read two ways at once without either crowding the other.

The first case is the divided kingdom. Judah, which keeps David's line and the Temple, stays on the main line. Northern Israel splits off in c. 931 BC, runs beneath it, and ends when Samaria falls in 722/720 BC.

A branch can:

- **split** from the main line at a year, curving away from it (Israel from the united kingdom);
- **start** on its own, with no split, as a story told in parallel (Egypt's dynasties beside the patriarchs);
- **end** at a year, its line stopping with a soft cap (Israel at Samaria's fall);
- **remerge**, curving back into the main line (Joseph sent ahead into Egypt, until Jacob's family joins him; Gen 37–46);
- **run on** past the edge of what's dated, if the story doesn't close it.

Main and branch are fixed per dataset, not per view: Judah is always the main line, because the Bible follows David's line through it.

## How it looks

### The lines

- The main line stays where it is, in the middle of the screen, and never moves to make room. Moving the line you're reading would lose the place.
- Two timelines can already share the screen, one above the line and one below, each keeping to its own half. So a branch belongs to its timeline's **half**, not to the screen: it runs on its timeline's own side, a fixed distance out from the main line (about 120px).
- Between the main line and its branch is a **band** of the main line's labels, about three rows. The branch's own labels go further out, beyond the branch line.
- So from the middle outwards, each half reads: main line, main labels, branch line, branch labels. One timeline alone works the same way on its own side, and its main labels still spread to the other side as now, so they lose nothing. Showing or hiding the second timeline never moves a branch.
- A second branch at the same time runs further out again, with its own band of labels before it.
- **The split** is one smooth S-curve, leaving the main line at the split year and settling onto the branch's own level over about 48px. A remerge is the same curve, mirrored. Both are drawn as one stroke with the line, so the branch reads as growing out of the main line, not as a separate thing laid next to it.
- **Zoomed out**, a branch too short on screen for its curves (under three curves' length) isn't drawn at all, and fades in as it grows past that. While it's hidden, the main line's labels have their full room back.
- **The main line's name** for the stretch a branch runs (`main` in branches.json, like "Judah") is written into a short break in the main line itself, just past the split, in the same small capitals, and kept in sight while the branch is.
- **A start** with no split begins with a round cap and its title. **An end** stops with a round cap, a short fade over the last 24px leading into it, so it reads as finished, not cut off.
- The branch's title, "NORTHERN ISRAEL", is written into a break in its own line just past the split, in small capitals, and stays in sight along the left edge while the branch is on screen. The main line's name is written the same way.

### Faded, but readable

- A branch is drawn quieter than the main line: its line, dots and labels at about 60% strength, in the soft ink. Its labels are still readable text and meet contrast for their size.
- Hovering or picking anything on a branch brings that one entry up to full strength, and the branch line under it, so what's being read is never faint.
- The branch never takes scarlet except for its picked entry, the same rule as everywhere else.

### Labels

- **Main-line labels on the branch's side** keep to the band between the lines wherever the branch runs. Elsewhere they reach out as far as now. The limit applies per label, by the years it covers: one whose dot is before the split but whose text would reach over the branch's years keeps to the band too, or gives way, so the main line thins out there while the branch is in view. A timeline alone still spreads its labels to the other side as well.
- The split and remerge curves cross that band. Labels may sit over them: the line passes beneath every label, card and title, and nearly vanishes where one covers it.
- **A branch opens like a collection.** Until it takes a quarter of the screen's width, it shows only its line and title, with its key and most important entries (importance 0 and 1) on it once the line is drawn. Then all its entries appear. Too small even for its line, it folds away, and its key entries (importance 0) sit on the main line until it's back. One picked from elsewhere shows anyway.
- **Branch labels go outwards from their own line**, away from the main line. What doesn't fit gathers into "14 more", as on the main line.
- Labels on different lines never share stems, rows or crowds. Each line lays out on its own.
- The years stay under the main line only. Both lines are on the same scale, so one axis serves both.

### Collections

- A collection lives on one line, and all its parts are on that line too. Its band runs along that line, with its title beside it, nested and shaded as now.
- Lanes stay for collections on one line that overlap without holding each other.

### Cards

- A picked entry on a branch opens away from its line, outwards, like any label. It keeps clear of its line's collection titles and of the band of main labels.

### Milestones

- Milestones fly from the main line only.

## How it behaves

- **Zoom and pan** move both lines together. They're one timeline.
- **Clicking** picks anything on either line.
- **Arrow keys**, with an entry picked:
  - Left and right step along that entry's own line only, in time.
  - Down goes into a collection, as now. On an entry that isn't a collection, down jumps to the line below, at the entry nearest in time.
  - Up comes out of a collection, as now. On a top-level entry of a branch, up jumps back to the line above, at the entry nearest in time.
- **The panel** names the branch under the date ("Northern Israel"), so it's clear which line an entry is on. "Part of" still names only the nearest collection.
- **Reduced motion:** the split curve is drawn, but nothing about it animates.

## Not enough room

- On a short screen (a phone held sideways), a half has no room for a band and a branch. The branch folds onto the main line: its entries sit among the main line's, faded, and its collections take lanes. Nothing is lost, only flattened.

## Data

- `data/mine/branches.json` lists each branch: `id`, `title`, its ends in `from` and `until`, and how: `splits` or starts on its own; `remerges` or ends. Each end is a year, or an entry whose start (for `from`) or end (for `until`) it takes, so it moves with that entry's date. Without one, the branch runs from its own first entry to its last.
- An entry joins a branch with `branch: "northern-israel"`. Without one, it's on the main line.
- The build checks that every branch's entries fall within its years, that a collection's parts are on its own line, and that branch ids are unique.
- The /dev form gets a Branch dropdown.

## The Divided Monarchy under this design

- Judah's kings sit on the main line, inside the Divided Monarchy, which runs c. 931–586 BC.
- Northern Israel's kings sit on the branch with no collection of their own: the branch, titled "Northern Israel", serves as one.
- Lanes are no longer needed for Israel and Judah.
