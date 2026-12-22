// The timeline on one canvas: a single line across the middle, with two slots of events
// sprouting from it on curved stems, one above and one below. What fits gets a label,
// crowds too close to label become one "14 more", and every event leaves a notch on the line.
// A period is tinted along the line, a short bar when it's too short to see. A shut collection
// is a ringed dot, its label a stack of cards with how many it holds; it grows into a band with its title once there's room; a collection's parts show only then.
// Collections can sit in collections, each opening only inside its open whole

import type { Dated as Event, Flag, Span } from '../shared/data.ts';
import { time } from './dom.ts';
import { turned } from './mode.ts';
import { even, type Scale } from './scale.ts';
import { spot } from './story.ts';
import { deepFrom, folded, place, ticks, today, yearLabel } from './ticks.ts';
import type { View } from './view.ts';

/** serif for the names of things, sans for everything else, on the type scale in STYLE.md */
const serif = '"Newsreader Variable", Georgia, serif';
const sans = '"Inter Variable", system-ui, sans-serif';
const dateFont = `400 12px ${sans}`;
const pickedFont = `500 17px ${serif}`;
const crowdFont = `500 12px ${sans}`;
/** a label's size: the very biggest turns, the most important, and the rest */
const topSize = 17;
const nameSize = 15;
const lesserSize = 13;
/** a label's size and weight by its rank */
const sizeOf = (rank: number): number =>
    rank <= 0 ? topSize : rank <= 1 ? nameSize : lesserSize;
const weightOf = (rank: number): number =>
    rank <= 0 ? 700 : rank <= 1 ? 600 : 400;
const pickedSize = 17;
const pickedWeight = 500;
/** how far a rank-1 label's ink goes from soft towards full */
const nameInk = 0.6;
/** the picked event's card: room inside its edge, and its corners */
const cardPad = 10;
const cardRound = 10;
/** the room between the stem and the card, which the stem's hook just spans */
const cardGap = 6;
const cardHeight = 52;
/** how far a card reaches past its label's middle, towards the line */
const cardNear = 10;
/** room a card keeps from the line and what sits on it: collection titles above it; the years,
 * and titles kept below them, beneath it */
const clearAbove = 26;
const clearBelow = 40;
/** room a card keeps from the top and bottom of the screen */
const cardMargin = 8;
/** how far the first row of labels stands off the line */
const stemBase = 36;
/** the height of the curve where a stem swings sideways */
const swing = 22;
const rowGap = 27;
const maxRows = 40;
/** how far a label may stray forward from its year, in pixels. Never back: its text starts at or after its year */
const maxShift = 80;
/** how far it may stray when nothing nearer fits, rather than go unlabelled */
const farShift = 240;
/** what a pixel of straying costs, against a pixel further out */
const shiftCost = 0.5;
/** how much nearer the line a new spot must be before a label leaves its old one */
const stay = rowGap;
/** unlabelled events closer than this, in pixels, crowd together, up to a crowd's reach */
const crowdGap = 16;
/** events closer than this, in pixels, share a stem: any nearer and the earlier one's stem
 * would have to pass through the later one's label */
const bunchGap = 10;
const crowdReach = 120;
/** how long the zoom must rest before labels spread out for a closer view, in ms */
const rest = 150;
const margin = 48;
/** how much of the screen's width a branch must take before its entries show */
const opens = 1 / 4;
/** how far below the width it opened at an open collection must shrink before it shuts */
const stays = 2 / 3;
/** the width of a period too short to see, drawn as a bar instead */
const bar = 14;
/** how far above the line the dots for an uncertain date sit */
const whiskerRise = 10;
/** how long a collection's band takes to grow or fade, in ms */
const growth = 240;
const headFont = `500 11px ${sans}`;
/** a lens's milestones: their titles, the room they keep from the screen's edge, the step
 * between the heights they try, and how faint they are */
const flagFont = `italic 500 15px ${serif}`;
const flagInset = 20;
const flagRow = 22;
const flagFade = 0.85;
/** a followed thread: how faint it leaves everything else, and how much of it a label hides */
const hushed = 0.1;
const threadHidden = 0.85;
/** how faint the poles are, the least height a flag flies at, and how much of one a label it
 * can't escape hides */
const poleFade = 0.45;
const flagNear = 132;
const flagHidden = 0.7;
/** how far the dotted stretch still to come runs past today, and where on it a milestone
 * still to come flies, in pixels: it has no years, so it's the same at every zoom */
const toCome = 180;
const yetAt = 120;
/** a milestone: flown from an entry, or with none from the stretch still to come. A click tells
 * of it, if it's written up, or else opens its entry or reads its passage */
export type Milestone = { title: string; e?: Event; span?: Span; flag?: Flag };
/** a promise kept: an arc over the line from the entry where it's made to the one where it's
 * kept, or on to the stretch still to come. `key` is its milestone's, so they light together */
export type Arc = {
    id: string;
    from: Event;
    to?: Event;
    key: string;
    /** what a loose end's tag says */
    title?: string;
};
/** how faint an arc rests, unnamed, and how faint while others are lit; how far one may stray
 * from the pointer and still be on it, and how much of one a label hides */
const arcRest = 0.4;
const arcAside = 0.15;
const arcReach = 6;
const arcHidden = 0.85;
/** each lit arc's name, over its peak, once it's drawn out this far */
const peakFont = `italic 500 12px ${serif}`;
const peakFrom = 0.5;
/** the steps an arc's height tries, out and in from its own, to clear the other arcs' names;
 * and the least it stands out */
const riseStep = 14;
const riseLeast = 16;
/** a promise still to keep: its loose end floats in a tag past today, so far along the dotted
 * stretch and so high, each next one a row higher */
const tagFont = `italic 500 13px ${serif}`;
const looseAt = 36;
const looseLow = 40;
const looseRow = 28;
/** how much of a branch's line a label over it hides */
const branchHidden = 0.85;
/** how much of the stems passing under a hovering label it hides */
const stemHidden = 0.85;
/** room a collection title keeps from the ends of its band */
const headGap = 12;
/** collections side by side in time take lanes: how far apart their bands and their titles
 * stand, and the room each lane past the first takes from the labels */
const laneBand = 8;
const laneTitle = 14;
const laneRoom = laneBand + laneTitle;
/** a branch: how far out from the line before it its own line runs, how long its curves out of
 * and back into the main line are, and how faint it is with all it holds */
const branchGap = 120;
const curve = 48;
const branchFade = 0.6;
/** the rows of labels kept between a line and a branch further out */
const bandRows = Math.floor((branchGap - stemBase - 30) / rowGap) + 1;
/** room a sticky collection title keeps from the screen's edges */
const edge = 16;
/** how far below the line the years sit */
const yearDrop = 15;
/** how far under the years the eras' names sit */
const eraDrop = 15;
/** how far above the line an upper timeline's eras' names sit */
const eraRise = 15;
/** room kept left of a stem, from the stem to its text, and after the text */
const before = 6;
const textGap = 10;
const after = 14;
/** a shut collection's label, a small stack of cards: room inside its ends, how far down and
 * right the card behind peeks out, and how tall it is */
const stackPad = 6;
const stackPeek = 3;
const stackHeight = 22;

type Ink = {
    paper: string;
    /** the picked event's card, and its title */
    card: string;
    title: string;
    ink: string;
    soft: string;
    rule: string;
    scarlet: string;
    shade: string;
    /** two merged timelines' colours, the first's and the second's */
    pair: [string, string];
    /** how long a card takes to open, in ms; none when motion is reduced */
    slow: number;
};

const still = matchMedia('(prefers-reduced-motion: reduce)');
/** on a phone it's all drawn smaller, as on a wider screen, so more of the line shows at once */
const phone = matchMedia('(max-width: 639px)');
export const phoneSize = 0.75;

const readInk = (): Ink => {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string): string => css.getPropertyValue(name).trim();
    return {
        paper: v('--st-paper'),
        card: v('--st-surface'),
        title: v('--st-card-title'),
        ink: v('--st-ink'),
        soft: v('--st-ink-soft'),
        rule: v('--st-rule'),
        scarlet: v('--st-scarlet'),
        shade: v('--st-shade'),
        pair: [v('--st-first'), v('--st-second')],
        slow: still.matches ? 0 : time(v('--st-slow')),
    };
};

/** the style guide's curves, near enough: settling in, and moving from one state to another */
const easeOut = (p: number): number => 1 - (1 - p) ** 4;
const easeBoth = (p: number): number =>
    p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
/** how far into the settling curve a given openness lies, so a card can pick up where it was */
const unease = (k: number): number => 1 - (1 - k) ** (1 / 4);
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** a colour, written as hex or rgba, as its channels */
const channels = (c: string): [number, number, number, number] => {
    if (c.startsWith('#')) {
        // the build shortens colours: #abc, and rgba as #rrggbbaa
        const hex = c.length < 7 ? c.replace(/[^#]/g, '$&$&') : c;
        const [r = 0, g = 0, b = 0, a = 255] = (
            hex.slice(1).match(/../g) ?? []
        ).map((x) => parseInt(x, 16));
        return [r, g, b, a / 255];
    }
    const [r = 0, g = 0, b = 0, a = 1] = (c.match(/[\d.]+/g) ?? []).map(Number);
    return [r, g, b, a];
};

/** a colour partway from one to another */
const blend = (from: string, to: string, k: number): string => {
    const a = channels(from);
    const b = channels(to);
    const [r, g, bl, al] = a.map((v, i) => mix(v, b[i]!, k));
    return `rgba(${Math.round(r!)}, ${Math.round(g!)}, ${Math.round(bl!)}, ${al})`;
};

/** a colour with some see-through */
const alpha = (c: string, a: number): string => {
    const [r, g, b] = channels(c);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
};

/** two years as one span: '1220–1213 BC', 'AD 30–33', '4 BC – AD 30' */
const pair = (a: number, b: number, join = '–'): string =>
    a <= 0 && b <= 0 && a > -10_000
        ? `${1 - a}${join}${1 - b} BC`
        : a > 0 && b > 0
          ? `AD ${a}${join}${b}`
          : `${yearLabel(a)}${join === '–' ? ' – ' : join}${yearLabel(b)}`;

/** when an event happened, and the answers it hangs on: 'c. 1220–1213 BC · late Exodus'.
 * Bounds show only where the entry gives its own, not ones counted along from something else */
export const dateText = (e: Event): string => {
    const w = e.when;
    if (e.back !== undefined) return 'Undated';
    let text =
        (w.rough ? 'c. ' : '') +
        (w.until !== undefined ? pair(w.at, w.until) : yearLabel(w.at));
    const low = w.earliest ?? w.at;
    const high = w.latest ?? w.until ?? w.at;
    // deep-time bounds can read the same once rounded, and then say nothing
    if (
        !w.carried &&
        (w.earliest !== undefined || w.latest !== undefined) &&
        yearLabel(low) !== yearLabel(high)
    )
        text += `, sometime between ${pair(low, high, ' and ')}`;
    return w.by ? `${text} · ${w.by.join(', ')}` : text;
};

/** where an event's dot sits: the middle of its year, or of the first year of something that
 * lasted, or its turn in a stretch of undated story */
const dotYear = spot;

/** where a year falls in a list sorted by year: the first item at it, or past it */
const seek = <T>(
    list: T[],
    year: (t: T) => number,
    at: number,
    past: boolean,
): number => {
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        const y = year(list[mid]!);
        if (y < at || (past && y === at)) lo = mid + 1;
        else hi = mid;
    }
    return lo;
};

/** taken stretches of one row, sorted and never touching */
type Taken = [number, number][];

/** the first stretch in a row that ends after a */
const firstAfter = (row: Taken, a: number): number => {
    let lo = 0;
    let hi = row.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (row[mid]![1] <= a) lo = mid + 1;
        else hi = mid;
    }
    return lo;
};

const clear = (row: Taken | undefined, a: number, b: number): boolean => {
    const next = row?.[firstAfter(row, a)];
    return !next || next[0] >= b;
};

const take = (rows: Taken[], i: number, a: number, b: number): void => {
    const row = (rows[i] ??= []);
    row.splice(firstAfter(row, a), 0, [a, b]);
};

/** a label's side, row, and how far it strays sideways from its year */
type Spot = { dir: number; row: number; shift: number };

/** something with a label: one event, or a crowd of them too close to label each */
type Mark = {
    key: string;
    year: number;
    title: string;
    font: string;
    e?: Event;
    /** how many entries a collection holds */
    held?: number;
    /** the years a crowd covers */
    crowd?: View;
};

/** what a click can land on: an event, a crowd to zoom into, a passage to read, or a milestone
 * to tell of */
export type Target =
    | { e: Event }
    | { years: View }
    | { span: Span }
    | { milestone: Milestone }
    | { arc: Arc };

export type Side = 'above' | 'below';

/** a branch beside the main line, its ends in places on the axis: see BRANCHES.md */
export type Line = {
    id: string;
    title: string;
    from: number;
    until?: number;
    splits: boolean;
    remerges: boolean;
    /** the main line's name while this runs beside it */
    main?: string;
};

export type Timeline = {
    draw: (view: View) => void;
    /** the scale for the last view drawn, for turning a pointer into a year */
    scale: () => Scale;
    /** fill a slot and its branches, or empty them */
    fill: (side: Side, events: Event[], lines?: Line[]) => void;
    /** move everything up or down, in pixels */
    lift: (dy: number) => void;
    /** where time begins, in places on the axis: nothing is drawn before it */
    begin: (at: number | undefined) => void;
    hit: (x: number, y: number) => Target | undefined;
    /** where a collection reaches, its parts and all; none for an entry that isn't one */
    reach: (e: Event) => View | undefined;
    /** whether a collection is open now, its parts showing */
    opened: (e: Event) => boolean;
    focus: (e: Event | undefined) => void;
    hover: (e: Event | undefined) => void;
    /** where the pointer is, to light the era under it and any milestone it's on; none once it
     * leaves */
    point: (x: number | undefined, y?: number) => void;
    /** the chosen lens's milestones, each at its entry; none to take them down. Today always
     * flies */
    flag: (flags: Milestone[]) => void;
    /** the milestone open in the panel, kept lit; none once it closes */
    mark: (m: Milestone | undefined) => void;
    /** the chosen lens's promises kept; none to take them down */
    arcs: (list: Arc[]) => void;
    /** the arc open in the panel, kept lit; none once it closes */
    markArc: (a: Arc | undefined) => void;
    /** which of two merged timelines an entry is from, to take its colour; none for no colours */
    tint: (of: ((e: Event) => 0 | 1 | undefined) | undefined) => void;
    /** the collections to keep shut, their parts filtered out */
    hold: (ids: Set<string>) => void;
    /** the entries the lens keeps at full strength while the rest fades */
    unfade: (ids: string[]) => void;
    /** follow a story thread: its stops joined in scarlet, drawn out from one of them, and the
     * rest faded back; none to let it go */
    follow: (stops: Event[], from?: Event) => void;
    /** the eras along the line, end to end */
    eras: (list: Era[]) => void;
    /** the entry nearest in time on the line just above or below an entry's own, if one shows */
    beside: (e: Event, way: 'up' | 'down') => Event | undefined;
};

/** where a label is drawn now: distance out, sideways stray and fade, easing towards `to` */
type Shown = {
    m: Mark;
    /** -1 above the line, 1 below */
    dir: number;
    d: number;
    s: number;
    a: number;
    to: { d: number; s: number; a: number };
};
type Slot = {
    /** sorted by year */
    events: Event[];
    /** the slot's own side: -1 above, 1 below. Alone, it spreads to both */
    home: number;
    /** how far its line is from the main line, out on its own side; 0 for the main line */
    at: number;
    /** the branch it draws, and its track: how many branches in from it, -1 for the main line */
    line?: Line;
    track: number;
    /** the zoom step it was last laid out for */
    level: number;
    shown: Map<string, Shown>;
    /** the shown labels sorted by year, so only those in sight are touched */
    order: Shown[];
    /** each collection's parts, by its id */
    parts: Map<string, Event[]>;
    /** the collections open at the zoom step laid out for */
    open: Set<string>;
    /** each open collection's lane, and the room the lanes past the first push the labels out */
    lanes: Map<string, number>;
    /** a branch too narrow on screen to show its entries yet, only its line */
    shut: boolean;
    /** a shut branch whose line is drawn: its most important entries show on it anyway */
    few: boolean;
    /** the branches further out that show, at the zoom step laid out for */
    beyond: string;
    room: number;
    /** room for labels below the line to keep clear of what sits under the years: the eras'
     * names on the main line, and collection titles where the slot keeps below */
    drop: number;
    /** the same above the line, for collection titles past an upper timeline's eras' names */
    lift: number;
    /** the lesser entries let go at the zoom step laid out for, to keep the labels off the edge */
    hidden: Set<string>;
    /** how far each collection's band has grown, 0 to 1, while it's open or fading out */
    grown: Map<string, number>;
    /** the furthest a label reaches right of its year, and out from the line each way */
    widest: number;
    up: number;
    down: number;
};
type Item = { n: Shown; x: number; tx: number; y: number; w: number };
/** where a card is drawn as it opens: its box, its title's row and start, and which side of
 * the stem it's on, 1 for the right */
type Frame = {
    left: number;
    top: number;
    w: number;
    h: number;
    row: number;
    text: number;
    side: number;
};
/** a card to draw once all else is drawn: its label, how far it's open, and where */
type Card = { it: Item; e: Event; k: number; f: Frame };
type Hit = {
    t: Target;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    /** only somewhere to point, with nothing drawn there to keep clear */
    bare?: boolean;
};
/** an era on the line: its name, and where it runs, in places on the axis */
export type Era = {
    title: string;
    from: number;
    until: number;
    /** the side of the line it keeps to, -1 above, when two timelines have eras of their own */
    side?: -1 | 1;
    /** which of two merged timelines' colours it takes */
    hue?: 0 | 1;
};

/** how long a reach is for opening and shutting: never less than a year, so one of a month
 * opens with the others that year */
const span = (r: View): number => Math.max(1, r.until - r.from);

/** where a collection reaches on the axis: over its parts, to the month where they have one,
 * else to the whole year; and over its own date where that runs past them, or it has none */
const reach = (whole: Event, parts: Event[]): View => {
    const ends = (parts.length ? parts : [whole]).map((e): [number, number] => {
        if (e.back !== undefined) return [spot(e), spot(e)];
        const { at, until, month } = e.when;
        const from = at + ((month ?? 1) - 1) / 12;
        return [
            place(from),
            place(
                until !== undefined
                    ? until + 1
                    : month === undefined
                      ? at + 1
                      : at + month / 12,
            ),
        ];
    });
    const { at, until = at } = whole.when;
    // one that takes its date from its parts never runs past them, so their months stand
    if (parts.length && whole.back === undefined) {
        const dated = parts.filter((e) => e.back === undefined);
        if (dated.every((e) => at < e.when.at))
            ends.push([place(at), place(at)]);
        if (dated.every((e) => until > (e.when.until ?? e.when.at)))
            ends.push([place(until + 1), place(until + 1)]);
    }
    return {
        from: Math.min(...ends.map((p) => p[0])),
        until: Math.max(...ends.map((p) => p[1])),
    };
};

/** across more years than this, entries of the least importance stay off, room or not */
const wideYears = 1500;

/** the ids of the first k entries to let go when labels crowd: the least important first, and
 * of those, the nearest to another entry. The same order at every zoom, so they go and come back
 * one by one */
const lesserOf = (events: Event[], k: number): string[] => {
    const apart = (a: Event | undefined, b: Event | undefined): number =>
        a && b ? Math.abs(dotYear(a) - dotYear(b)) : Infinity;
    const gap = (i: number): number =>
        Math.min(
            apart(events[i - 1], events[i]),
            apart(events[i], events[i + 1]),
        );
    return events
        .map((e, i) => ({ e, gap: gap(i) }))
        .filter(({ e }) => e.rank > 0)
        .sort((a, b) => b.e.rank - a.e.rank || a.gap - b.gap)
        .slice(0, k)
        .map(({ e }) => e.id);
};

/** each collection's parts: those that name it, none yet for one that only says it's one, and
 * none ever for a period */
const partsOf = (events: Event[]): Map<string, Event[]> => {
    const ids = new Set(events.map((e) => e.id));
    const parts = new Map<string, Event[]>();
    for (const e of events) {
        if ((e.collection || e.period) && !parts.has(e.id)) parts.set(e.id, []);
        if (e.partOf !== undefined && ids.has(e.partOf))
            parts.set(e.partOf, [...(parts.get(e.partOf) ?? []), e]);
    }
    return parts;
};

/** a collection's parts, theirs, and so on down */
const within = (s: Slot, id: string): Event[] =>
    (s.parts.get(id) ?? []).flatMap((e) => [e, ...within(s, e.id)]);

/** the collections here an entry sits in, nearest first */
const wholes = (s: Slot, e: Event): Event[] => {
    const out: Event[] = [];
    let w = s.events.find((x) => x.id === e.partOf);
    while (w && !out.includes(w)) {
        out.push(w);
        const up: string | undefined = w.partOf;
        w = s.events.find((x) => x.id === up);
    }
    return out;
};

const same = (a: Set<string>, b: Set<string>): boolean =>
    a.size === b.size && [...a].every((id) => b.has(id));

/** how much of the shorter of two collections may overlap the other and still count as end to end:
 * one power often falls in the year the next rises */
const hair = 0.02;

/** each open collection's and period's lane, so a shut one takes no room: one inside another
 * shares its lane, while ones side by side in time that don't hold each other go in lanes of
 * their own, the longest nearest the line */
const lanesOf = (s: Slot): Map<string, number> => {
    const list = [...s.open]
        .filter((id) => !s.events.find((e) => e.id === id)!.hides)
        .map((id) => {
            const w = s.events.find((e) => e.id === id)!;
            return { w, r: reach(w, within(s, id)), up: wholes(s, w) };
        })
        .sort(
            (p, q) =>
                p.up.length - q.up.length ||
                span(q.r) - span(p.r) ||
                p.r.from - q.r.from,
        );
    const lanes = new Map<string, number>();
    const placed: { w: Event; r: View; lane: number }[] = [];
    for (const { w, r, up } of list) {
        let lane = Math.max(0, ...up.map((u) => lanes.get(u.id) ?? 0));
        // only one inside another shares a rail with one it overlaps; end to end is fine
        const beside = placed.filter(
            (p) =>
                !up.includes(p.w) &&
                Math.min(p.r.until, r.until) - Math.max(p.r.from, r.from) >
                    hair * Math.min(span(p.r), span(r)),
        );
        // past every longer one it overlaps, even with a nearer lane free
        if (!up.length) lane = Math.max(lane, ...beside.map((p) => p.lane + 1));
        while (beside.some((p) => p.lane === lane)) lane++;
        lanes.set(w.id, lane);
        placed.push({ w, r, lane });
    }
    return lanes;
};

/** each branch's track: side by side in time, the later ones further out */
/** how much of a branch shows at a scale, 0 to 1: none while it's too short on screen for its
 * curves, fading in after. One that runs on has no end to be short of */
const seen = (l: Line, perYear: number): number =>
    l.until === undefined
        ? 1
        : Math.min(
              Math.max(
                  ((l.until - l.from) * perYear - 3 * curve) / (2 * curve),
                  0,
              ),
              1,
          );

/** how long a branch's curves are at a scale: the shortest zoomed out, drawing out into a
 * gentler S as it grows on screen, up to a longest */
const bendOf = (l: Line, perYear: number): number =>
    l.until === undefined
        ? curve * 2
        : Math.min(
              Math.max((l.until - l.from) * perYear * 0.06, curve),
              curve * 4,
          );

const tracksOf = (lines: Line[]): Map<string, number> => {
    const tracks = new Map<string, number>();
    const ends: number[] = [];
    for (const l of [...lines].sort((a, b) => a.from - b.from)) {
        let k = ends.findIndex((end) => end <= l.from);
        if (k < 0) k = ends.length;
        ends[k] = l.until ?? Infinity;
        tracks.set(l.id, k);
    }
    return tracks;
};

/** in order, a collection leading the parts that share its spot */
const inTime = (a: Event, b: Event): number =>
    dotYear(a) - dotYear(b) || Number(!!b.collection) - Number(!!a.collection);

const emptySlot = (
    home: number,
    events: Event[] = [],
    line?: Line,
    track = -1,
): Slot => ({
    events: [...events].sort(inTime),
    home,
    at: home * branchGap * (track + 1),
    line,
    track,
    level: NaN,
    shown: new Map(),
    order: [],
    parts: partsOf(events),
    open: new Set(),
    lanes: new Map(),
    shut: false,
    few: false,
    beyond: '',
    room: 0,
    drop: 0,
    lift: 0,
    hidden: new Set(),
    grown: new Map(),
    widest: 0,
    up: 0,
    down: 0,
});

export const timeline = (canvas: HTMLCanvasElement): Timeline => {
    const ctx = canvas.getContext('2d')!;
    let ink = readInk();
    let view: View = { from: 0, until: 1 };
    let scale = even(view, 1);
    let width = 0;
    let height = 0;
    let offset = 0;
    /** how much smaller than its own size it's drawn: less than 1 on a phone */
    let shrink = 1;
    let focused: Event | undefined;
    /** when the picked event was picked, for its card's opening */
    let opened = 0;
    /** the event picked before, its card folding away, and when it began to */
    let leaving: Event | undefined;
    let left = 0;
    /** how open the old card was when it began to fold */
    let leftFrom = 1;
    let hovered: Event | undefined;
    let hits: Hit[] = [];
    /** where the milestones are drawn before they're slipped under */
    const back = document.createElement('canvas');
    let flags: Milestone[] = [];
    /** where each milestone that opens something was drawn, the one the pointer is on, and the
     * one open in the panel */
    let flagHits: (Hit & { key: string })[] = [];
    let lit: string | undefined;
    let marked: string | undefined;
    /** the promises kept, the one the pointer is on and the one open in the panel, and how far
     * each lit one has drawn itself out, from where it's made */
    let arcs: Arc[] = [];
    let arcOn: string | undefined;
    let arcMarked: string | undefined;
    const out = new Map<string, number>();
    /** where each loose end's tag and each lit arc's name was drawn */
    let tagHits: { a: Arc; x0: number; y0: number; x1: number; y1: number }[] =
        [];
    /** the open arc's ends, which stay while the rest fades back, and the ends of every arc
     * lit, which come back to full strength while it's lit */
    let ends = new Set<string>();
    let spared = new Set<string>();
    /** the Biblical-Historical eras along the line, in places on the axis */
    let eras: Era[] = [];
    /** the era under the pointer, lit */
    let pointed: Era | undefined;
    /** where each milestone flies now, easing towards a height clear of the labels */
    const flown = new Map<string, number>();
    /** the stops of the thread followed, and the thread as drawn, which fades after it's let go */
    let stops = new Set<string>();
    let thread: Event[] = [];
    /** how far the rest has faded back, and how far the thread is drawn out, and from where */
    let hush = 0;
    let drawn = 1;
    let origin = 0;
    let cards: Card[] = [];
    let frame = 0;
    let last = 0;
    let easing = false;
    let timer = 0;
    /** the zoom has rested, so waiting slots lay out on the next draw */
    let due = false;

    const slots: Record<Side, Slot> = {
        above: emptySlot(-1),
        below: emptySlot(1),
    };
    /** each side's branches, with room for them */
    const lines: Record<Side, Slot[]> = { above: [], below: [] };
    /** what each side was given, to share out again when the room for branches changes */
    const given: Record<Side, { events: Event[]; lines: Line[] }> = {
        above: { events: [], lines: [] },
        below: { events: [], lines: [] },
    };
    const both = (): Slot[] => [slots.above, slots.below];
    const everything = (): Slot[] => [
        ...both(),
        ...lines.above,
        ...lines.below,
    ];
    const sideOf = (s: Slot): Side => (s.home < 0 ? 'above' : 'below');
    /** the sides a slot lays out on: a branch outwards only; a main line its own, or both when
     * the other is empty */
    const sidesOf = (s: Slot): number[] =>
        s.line || both().some((o) => o !== s && o.events.length)
            ? [s.home]
            : [s.home, -s.home];

    /** the key entries of branches folded out of sight, which sit on the main line meanwhile */
    let guests = new Set<Event>();

    /** whether half the screen holds a band of labels and this many branches past it */
    const roomFor = (tracks: number): boolean =>
        !tracks ||
        height / 2 >= branchGap * tracks + stemBase + 2 * rowGap + margin / 2;
    /** a side's main line and its branches. Without room for them, a branch's entries fold
     * onto the main line, faint among the rest */
    const share = (side: Side): void => {
        const { events, lines: list } = given[side];
        const home = side === 'above' ? -1 : 1;
        const tracks = tracksOf(list);
        const roomy = roomFor(Math.max(-1, ...tracks.values()) + 1);
        const apart = (e: Event): boolean =>
            roomy && e.branch !== undefined && tracks.has(e.branch);
        slots[side] = emptySlot(
            home,
            events.filter((e) => !apart(e)),
        );
        lines[side] = roomy
            ? list.map((l) =>
                  emptySlot(
                      home,
                      events.filter((e) => e.branch === l.id),
                      l,
                      tracks.get(l.id)!,
                  ),
              )
            : [];
    };

    const widths = new Map<string, number>();
    const measure = (text: string, font: string): number => {
        const key = font + text;
        let w = widths.get(key);
        if (w === undefined) {
            ctx.font = font;
            w = ctx.measureText(text).width;
            widths.set(key, w);
        }
        return w;
    };

    /** shown whatever else isn't: the one picked, a followed thread's stops, and the open arc's
     * ends */
    const kept = (e: Event): boolean =>
        e === focused || stops.has(e.id) || ends.has(e.id);
    const matters = (e: Event): number =>
        e === focused ? 2 : stops.has(e.id) || ends.has(e.id) ? 1 : 0;
    /** how strong everything off the thread, or off the open arc, is */
    const aside = (): number => mix(1, hushed, easeBoth(hush));
    /** the entries the lens keeps at full strength */
    let unfaded = new Set<string>();
    /** on the thread followed, an end of the arc open or of one lit, or kept by the lens */
    const onThread = (e: Event): boolean =>
        ends.has(e.id) ||
        spared.has(e.id) ||
        unfaded.has(e.id) ||
        thread.some((x) => x.id === e.id);

    const bold = (m: Mark): boolean => (m.e?.rank ?? 2) <= 1;
    let tinted: ((e: Event) => 0 | 1 | undefined) | undefined;
    /** the collections kept shut */
    let held = new Set<string>();
    /** the colour an entry takes from its timeline, when two are merged */
    const hue = (e: Event | undefined): string | undefined => {
        const i = e && tinted?.(e);
        return i === undefined ? undefined : ink.pair[i];
    };
    const dotInk = (m: Mark): string =>
        hue(m.e) ?? (bold(m) ? ink.ink : ink.soft);
    const stemInk = (m: Mark): string => {
        const c = hue(m.e);
        if (c) return blend(ink.rule, c, bold(m) ? 0.8 : 0.4);
        return bold(m) ? ink.soft : ink.rule;
    };
    /** a label's ink by its rank: full for the very biggest turns, a step softer for the most
     * important, soft for the rest */
    const inkOf = (m: Mark): string => {
        const rank = m.e?.rank ?? 2;
        const c = hue(m.e);
        if (c)
            return blend(c, ink.soft, rank <= 0 ? 0 : rank <= 1 ? 0.15 : 0.35);
        return rank <= 0
            ? ink.ink
            : rank <= 1
              ? blend(ink.soft, ink.ink, nameInk)
              : ink.soft;
    };

    /** an event's label, on a stem from its own year or from the point it shares */
    /** how many entries a collection holds; none for anything else */
    const heldBy = (e: Event): number =>
        everything()
            .find((s) => s.parts.has(e.id))
            ?.parts.get(e.id)?.length ?? 0;
    /** a card's second line: when it was, after how much a collection holds */
    const subline = (e: Event): string => {
        const n = heldBy(e);
        return n
            ? `${n} event${n === 1 ? '' : 's'} · ${dateText(e)}`
            : dateText(e);
    };
    /** how wide a label is, a collection's stack and count with it */
    const wide = (m: Mark): number =>
        measure(m.title, m.font) +
        (m.held
            ? measure(`${m.held}`, crowdFont) + stackPad * 3 + 8 + stackPeek
            : 0);
    /** where a label's text starts, past its stem */
    const inset = (m: Mark | undefined): number =>
        textGap + (m?.held ? stackPad : 0);

    const markOf = (e: Event, year = dotYear(e)): Mark => ({
        key: e.id,
        year,
        title: e.title,
        font: `${weightOf(e.rank)} ${sizeOf(e.rank)}px ${serif}`,
        held: heldBy(e),
        e,
    });

    const crowdOf = (events: Event[]): Mark => {
        const from = dotYear(events[0]!);
        const until = dotYear(events[events.length - 1]!);
        return {
            key: `crowd ${events[0]!.id}`,
            year: (from + until) / 2,
            title: `${events.length} more`,
            font: crowdFont,
            crowd: { from, until },
        };
    };

    /** as many rows as fit between the line and the edge of the screen */
    const budget = (s: Slot): number =>
        Math.min(
            maxRows,
            Math.max(
                2,
                Math.floor(
                    (height / 2 -
                        Math.abs(s.at) -
                        stemBase -
                        s.room -
                        Math.max(s.drop, s.lift) -
                        margin / 2) /
                        rowGap,
                ) + 1,
            ),
        );

    /** each label's spot: the row nearest the line, straying as little as it can, clear of
     * every other label and of the stems rising past, with no two stems crossing.
     * The picked first, then right to left, so overlapping labels step outwards
     * leftwards like a staircase. Events at one point share a stem; what's left over
     * gathers into crowds */
    const layout = (
        s: Slot,
        perYear: number,
    ): Map<string, { m: Mark; spot: Spot }> => {
        const sides = sidesOf(s);
        /** each side's rows: its labels, the stems rising past them, and the labels that hover.
         * A stem may pass under a hovering label, and a hovering label over a stem */
        const taken = new Map<number, Taken[]>(sides.map((d) => [d, []]));
        const poles = new Map<number, Taken[]>(sides.map((d) => [d, []]));
        const aloft = new Map<number, Taken[]>(sides.map((d) => [d, []]));
        /** each side's stems as [dot, column], sorted by dot */
        const stems = new Map<number, [number, number][]>(
            sides.map((d) => [d, []]),
        );
        const most = budget(s);
        const further = beyondAt(s, perYear);
        /** the rows a label at a year may take on a side: only the band, where a branch runs
         * further out over that year */
        const mostAt = (dir: number, year: number): number =>
            dir === s.home &&
            further.some(
                (o) =>
                    o.line!.from <= year && year <= (o.line!.until ?? Infinity),
            )
                ? Math.min(most, bandRows)
                : most;
        /** a label past the band that would reach over a branch further out */
        const over = (
            dir: number,
            row: number,
            a: number,
            b: number,
        ): boolean =>
            dir === s.home &&
            row >= bandRows &&
            further.some(
                (o) =>
                    o.line!.from * perYear < b &&
                    a < (o.line!.until ?? Infinity) * perYear,
            );
        const placed = new Map<string, { m: Mark; spot: Spot }>();
        type Found = { row: number; at: number; cost: number };

        /** a stem from x to column t keeps the stems on its side in order, so none cross */
        const inOrder = (dir: number, x: number, t: number): boolean => {
            const list = stems.get(dir)!;
            const i = seek(list, (p) => p[0], x, false);
            const prev = list[i - 1];
            const next = list[i];
            return (!prev || prev[1] + 4 <= t) && (!next || t + 4 <= next[1]);
        };

        /** labels stacked from row r up one stem at column t, the stem clear below them; one
         * that hovers has no stem, and minds only other labels */
        const fits = (
            dir: number,
            r: number,
            t: number,
            rights: number[],
            most: number,
            free: boolean,
        ): boolean => {
            if (r + rights.length > most) return false;
            const rows = taken.get(dir)!;
            const up = poles.get(dir)!;
            const high = aloft.get(dir)!;
            if (!free)
                for (let i = 0; i < r; i++)
                    if (
                        !clear(rows[i], t - 2, t + 2) ||
                        !clear(up[i], t - 2, t + 2)
                    )
                        return false;
            return rights.every((right, j) => {
                const [a, b, i] = [t - before, t + right, r + j];
                return (
                    clear(rows[i], a, b) &&
                    clear(high[i], a, b) &&
                    (free || clear(up[i], a, b)) &&
                    !over(dir, i, a, b)
                );
            });
        };

        /** the cheapest spot on one side, if any beats the cost to beat */
        const search = (
            dir: number,
            x: number,
            rights: number[],
            beat: number,
            most: number,
            reach: number,
            free: boolean,
        ): Found | undefined => {
            const all = [taken, poles, aloft].map((m) => m.get(dir)!);
            const widest = Math.max(...rights);
            let best: Found | undefined;
            for (
                let r = 0;
                r + rights.length <= most && r * rowGap < (best?.cost ?? beat);
                r++
            ) {
                // straight up, or butted against a label or stem nearby
                const tries = [x];
                for (let i = 0; i < r + rights.length; i++)
                    for (const rows of all) {
                        const row = rows[i];
                        if (!row) continue;
                        for (
                            let j = firstAfter(row, x - reach - before);
                            j < row.length && row[j]![0] < x + reach + widest;
                            j++
                        ) {
                            const [a, b] = row[j]!;
                            if (i < r) tries.push(b + 3, a - 3);
                            else tries.push(b + before, a - rights[i - r]!);
                        }
                    }
                const at = tries
                    .filter((t) => t >= x && t - x <= reach)
                    .sort((a, b) => a - b)
                    .find(
                        (t) =>
                            fits(dir, r, t, rights, most, free) &&
                            (free || inOrder(dir, x, t)),
                    );
                if (at === undefined) continue;
                const cost = r * rowGap + Math.abs(at - x) * shiftCost;
                if (cost < (best?.cost ?? beat)) best = { row: r, at, cost };
            }
            return best;
        };

        /** place labels up one stem, given oldest first, so they read oldest to most recent
         * down the page on either side; false if they don't fit */
        const put = (marks: Mark[]): boolean => {
            const x = marks[0]!.year * perYear;
            /** the labels on a side, innermost first */
            const stack = (dir: number): Mark[] =>
                dir < 0 ? [...marks].reverse() : marks;
            const widths = (dir: number): number[] =>
                stack(dir).map((m) => textGap + wide(m) + after);
            let best: (Found & { dir: number }) | undefined;
            const year = marks[0]!.year;
            const free = marks.every(floats);
            for (const reach of [maxShift, farShift]) {
                if (best) break;
                for (const dir of sides) {
                    const rights = widths(dir);
                    const found = search(
                        dir,
                        x,
                        rights,
                        best?.cost ?? Infinity,
                        // straying far, only in the row nearest the line, so a long stem
                        // never climbs past another label
                        reach === maxShift
                            ? mostAt(dir, year)
                            : Math.min(mostAt(dir, year), rights.length),
                        reach,
                        free,
                    );
                    if (found) best = { dir, ...found };
                }
            }

            // a stem keeps its old spot unless a new one is clearly nearer the line
            for (const dir of sides) {
                const old = s.shown.get(`${dir} ${stack(dir)[0]!.key}`);
                if (!old?.to.a) continue;
                const row = Math.round(
                    (old.to.d -
                        stemBase -
                        s.room -
                        (dir > 0 ? s.drop : s.lift)) /
                        rowGap,
                );
                const at = x + old.to.s;
                const cost = row * rowGap + Math.abs(old.to.s) * shiftCost;
                if (
                    old.to.s >= 0 &&
                    cost <= (best?.cost ?? Infinity) + stay &&
                    fits(dir, row, at, widths(dir), mostAt(dir, year), free) &&
                    (free || inOrder(dir, x, at))
                )
                    best = { dir, row, at, cost };
            }

            if (!best) return false;
            const { dir, row, at } = best;
            const rows = (free ? aloft : taken).get(dir)!;
            widths(dir).forEach((right, j) =>
                take(rows, row + j, at - before, at + right),
            );
            if (!free) {
                // the stem's path through the rows it rises past
                const up = poles.get(dir)!;
                for (let i = 0; i < row; i++) take(up, i, at - 2, at + 2);
                const list = stems.get(dir)!;
                list.splice(
                    seek(list, (p) => p[0], x, false),
                    0,
                    [x, at],
                );
            }
            stack(dir).forEach((m, j) =>
                placed.set(`${dir} ${m.key}`, {
                    m,
                    spot: { dir, row: row + j, shift: at - x },
                }),
            );
            return true;
        };

        // events a few pixels apart share a stem, at the first
        const bunches: Event[][] = [];
        // an open collection gives way to its band and its parts; a shut one hides them, all the
        // way down, but for the one picked and a followed thread's stops
        // a shut branch shows only the one picked and, once drawn, its most important
        const shows = (e: Event): boolean =>
            (!s.line || !guests.has(e)) &&
            (!s.shut || kept(e) || (s.few && e.rank <= 1)) &&
            !s.open.has(e.id) &&
            (!s.hidden.has(e.id) || kept(e)) &&
            (wholes(s, e).every((w) => s.open.has(w.id)) || kept(e));
        for (const e of s.events.filter(shows)) {
            const bunch = bunches[bunches.length - 1];
            if (bunch && (dotYear(e) - dotYear(bunch[0]!)) * perYear < bunchGap)
                bunch.push(e);
            else bunches.push([e]);
        }
        /** each event's place in time, the text settling a shared year */
        const order = new Map(s.events.map((e, i) => [e, i]));
        const firstYear = new Map(bunches.map((b) => [b, dotYear(b[0]!)]));
        const picked = (es: Event[]): number => Math.max(...es.map(matters));
        for (const bunch of bunches)
            bunch.sort((a, b) => matters(b) - matters(a));
        bunches.sort(
            (a, b) =>
                picked(b) - picked(a) || firstYear.get(b)! - firstYear.get(a)!,
        );

        const left: Event[] = [];
        for (const bunch of bunches) {
            const year = firstYear.get(bunch)!;
            // as many of the bunch as fit, the picked first, then stacked in time
            let k = bunch.length;
            while (
                k &&
                !put(
                    bunch
                        .slice(0, k)
                        .sort((a, b) => order.get(a)! - order.get(b)!)
                        .map((e) => markOf(e, year)),
                )
            )
                k--;
            left.push(...bunch.slice(k));
        }
        left.sort((a, b) => dotYear(a) - dotYear(b));

        let crowd: Event[] = [];
        const close = (): void => {
            if (crowd.length > 1) put([crowdOf(crowd)]);
            crowd = [];
        };
        for (const e of left) {
            const x = dotYear(e) * perYear;
            const head = crowd[0];
            const prev = crowd[crowd.length - 1];
            if (
                head &&
                prev &&
                (x - dotYear(prev) * perYear > crowdGap ||
                    x - dotYear(head) * perYear > crowdReach)
            )
                close();
            crowd.push(e);
        }
        close();
        return placed;
    };

    /** the collections open at a zoom step: wide enough, and inside open ones */
    /** the branches further out than a slot's line that show at a scale: a hidden one keeps no
     * band of labels and no curves to keep off */
    const beyondAt = (s: Slot, perYear: number): Slot[] =>
        lines[sideOf(s)].filter(
            (o) => o.track > s.track && seen(o.line!, perYear) > 0,
        );
    const beyondKey = (s: Slot, level: number): string =>
        beyondAt(s, 2 ** (level / 4))
            .map((o) => o.line!.id)
            .join(' ');

    /** whether a branch is too narrow at a zoom step to show its entries: it opens once it
     * takes a quarter of the screen's width */
    const shutAt = (s: Slot, level: number): boolean => {
        const l = s.line;
        if (!l) return false;
        const until = l.until ?? Math.max(l.from, scale.year(width));
        return (until - l.from) * 2 ** (level / 4) < width * opens;
    };

    /** whether a shut branch is drawn at a zoom step, so its key and most important entries show */
    const fewAt = (s: Slot, level: number): boolean =>
        !!s.line && shutAt(s, level) && seen(s.line, 2 ** (level / 4)) > 0;

    /** bring the key entries of branches folded at a zoom step onto the main line, and send the
     * rest back */
    const host = (level: number): void => {
        const all = [...lines.above, ...lines.below];
        const folded = all.filter((s) => shutAt(s, level) && !fewAt(s, level));
        const now = new Set(
            folded.flatMap((s) => s.events.filter((e) => e.rank === 0)),
        );
        for (const s of both()) {
            const theirs = new Set(lines[sideOf(s)].flatMap((o) => o.events));
            const was = s.events.filter((e) => guests.has(e) && theirs.has(e));
            const is = [...theirs].filter((e) => now.has(e));
            if (is.length === was.length && is.every((e) => was.includes(e)))
                continue;
            s.events = [...s.events.filter((e) => !theirs.has(e)), ...is].sort(
                inTime,
            );
            s.level = NaN;
            for (const o of lines[sideOf(s)]) o.level = NaN;
        }
        guests = now;
    };

    const openAt = (s: Slot, level: number): Set<string> => {
        const perYear = 2 ** (level / 4);
        const wide = new Set(
            [...s.parts.keys()].filter((id) => {
                if (held.has(id)) return false;
                const w = s.events.find((e) => e.id === id)!;
                const r = reach(w, within(s, id));
                // one open shuts only well below where it opened, so a little zoom doesn't flicker
                return (
                    span(r) * perYear >=
                    (measure(w.title.toUpperCase(), headFont) + 2 * headGap) *
                        (s.open.has(id) ? stays : 1)
                );
            }),
        );
        return new Set(
            [...wide].filter((id) =>
                wholes(
                    s,
                    s.events.find((e) => e.id === id)!,
                ).every((w) => wide.has(w.id)),
            ),
        );
    };

    /** whether eras' names sit on this side of a slot's line, in the way of its labels there */
    const named = (s: Slot, dir: 1 | -1): boolean =>
        s.track === -1 &&
        sidesOf(s).includes(dir) &&
        eras.some((r) => (r.side ?? 1) === dir);

    /** a slot's lanes and labels for the collections open in it, letting lesser entries go while
     * the labels would reach the screen's edge */
    const arrange = (s: Slot, level: number): ReturnType<typeof layout> => {
        const perYear = 2 ** (level / 4);
        const lanes = lanesOf(s);
        s.room = laneRoom * Math.max(0, ...lanes.values());
        // one shutting keeps its lane while its band fades
        s.lanes = new Map([
            ...[...s.lanes].filter(([id]) => s.grown.has(id)),
            ...lanes,
        ]);
        s.drop =
            (named(s, 1) ? laneTitle : 0) +
            (s.home > 0 && sidesOf(s).length === 1 && s.open.size
                ? laneTitle
                : 0);
        // above, a name alone fits under the first row
        s.lift = named(s, -1) && s.open.size ? laneTitle : 0;
        // while the labels would reach the screen's edge, lesser entries go, a few more each
        // step out: the least important first, and the most crowded of those. Each screen's
        // width of the line is judged on its own, so a crowd in one stretch leaves the rest be
        const most = budget(s);
        const stretch = (year: number): number =>
            Math.floor((year * perYear) / Math.max(width, 1));
        const stretches = new Map<number, Event[]>();
        for (const e of s.events) {
            const k = stretch(dotYear(e));
            stretches.set(k, [...(stretches.get(k) ?? []), e]);
        }
        /** the stretches where labels reach the edge */
        const full = (p: ReturnType<typeof layout>): Set<number> =>
            new Set(
                [...p.values()]
                    .filter(({ spot }) => spot.row >= most - 1)
                    .map(({ m }) => stretch(m.year)),
            );
        // zoomed far out, the least of them go whatever the room
        const minor =
            width / perYear >= wideYears
                ? s.events.filter((e) => e.rank > 1).map((e) => e.id)
                : [];
        /** the first so many lesser entries of each stretch */
        const without = (counts: Map<number, number>): Set<string> =>
            new Set([
                ...minor,
                ...[...counts].flatMap(([k, n]) =>
                    lesserOf(stretches.get(k) ?? [], n),
                ),
            ]);
        s.hidden = new Set(minor);
        let placed = layout(s, perYear);
        const crowded = full(placed);
        if (crowded.size) {
            const range = new Map(
                [...crowded].map((k) => [
                    k,
                    {
                        lo: 1,
                        hi: (stretches.get(k) ?? []).filter((e) => e.rank > 0)
                            .length,
                    },
                ]),
            );
            while ([...range.values()].some((r) => r.lo < r.hi)) {
                const mids = new Map(
                    [...range].map(([k, r]) => [
                        k,
                        r.lo < r.hi ? (r.lo + r.hi) >> 1 : r.lo,
                    ]),
                );
                s.hidden = without(mids);
                const still = full(layout(s, perYear));
                for (const [k, r] of range) {
                    if (r.lo >= r.hi) continue;
                    if (still.has(k)) r.lo = mids.get(k)! + 1;
                    else r.hi = mids.get(k)!;
                }
            }
            s.hidden = without(new Map([...range].map(([k, r]) => [k, r.lo])));
            placed = layout(s, perYear);
        }
        return placed;
    };

    /** the open collections none of whose parts would show: each one let go, or shut itself
     * with nothing of its own showing */
    const emptied = (s: Slot): Set<string> =>
        new Set(
            [...s.open].filter((id) => {
                const parts = s.parts.get(id) ?? [];
                return (
                    parts.length > 0 &&
                    parts.every(
                        (e) =>
                            s.hidden.has(e.id) &&
                            !s.open.has(e.id) &&
                            e !== focused,
                    )
                );
            }),
        );

    /** lay a slot out for a zoom step. Within a step the years only spread,
     * so labels laid out at the step's start stay clear of each other */
    const relayout = (s: Slot, level: number): void => {
        s.level = level;
        s.shut = shutAt(s, level);
        s.few = fewAt(s, level);
        s.beyond = beyondKey(s, level);
        s.open = s.shut ? new Set() : openAt(s, level);
        let placed = arrange(s, level);
        // a collection opens only once some of its parts can show: while crowding would let them
        // all go, it stays shut, its own label kept, and so do the ones inside it
        for (let empty = emptied(s); empty.size; empty = emptied(s)) {
            s.open = new Set(
                [...s.open].filter(
                    (id) =>
                        !empty.has(id) &&
                        !wholes(
                            s,
                            s.events.find((e) => e.id === id)!,
                        ).some((w) => empty.has(w.id)),
                ),
            );
            placed = arrange(s, level);
        }
        for (const [key, n] of s.shown)
            if (!placed.has(key)) n.to = { ...n.to, a: 0 };
        for (const [key, { m, spot }] of placed) {
            const to = {
                d:
                    stemBase +
                    s.room +
                    (spot.dir > 0 ? s.drop : s.lift) +
                    spot.row * rowGap,
                s: spot.shift,
                a: 1,
            };
            const n = s.shown.get(key);
            if (n) {
                n.m = m;
                n.to = to;
            } else
                s.shown.set(key, {
                    m,
                    dir: spot.dir,
                    d: to.d,
                    s: to.s,
                    a: 0,
                    to,
                });
        }
        s.widest = 0;
        s.up = 0;
        s.down = 0;
        for (const n of s.shown.values()) {
            s.widest = Math.max(s.widest, textGap + wide(n.m) + farShift);
            if (!n.to.a) continue;
            const out = n.to.d + Math.abs(s.at);
            if (n.dir < 0) s.up = Math.max(s.up, out);
            else s.down = Math.max(s.down, out);
        }
        for (const [key, n] of s.shown) {
            // only what's in sight eases; the rest goes straight to its spot
            const x = scale.x(n.m.year);
            if (x < -s.widest || x > width + maxShift) {
                n.d = n.to.d;
                n.s = n.to.s;
                n.a = n.to.a;
            }
            if (!n.a && !n.to.a) s.shown.delete(key);
        }
        s.order = [...s.shown.values()].sort((p, q) => p.m.year - q.m.year);
    };

    /** move the labels in sight a step towards their spots; true while any still moves */
    const ease = (s: Slot, from: number, end: number, dt: number): boolean => {
        const k = 1 - Math.exp(-dt / 140);
        let moving = false;
        for (let i = from; i < end; i++) {
            const n = s.order[i]!;
            if (
                Math.abs(n.to.d - n.d) < 0.3 &&
                Math.abs(n.to.s - n.s) < 0.3 &&
                Math.abs(n.to.a - n.a) < 0.02
            ) {
                n.d = n.to.d;
                n.s = n.to.s;
                n.a = n.to.a;
                continue;
            }
            n.d += (n.to.d - n.d) * k;
            n.s += (n.to.s - n.s) * k;
            n.a += (n.to.a - n.a) * k;
            moving = true;
        }
        return moving;
    };

    const middle = (): number => height / 2 + offset;
    /** where time begins, if it does: the line and years start there */
    let start: number | undefined;
    const startX = (): number =>
        start === undefined ? 0 : Math.min(Math.max(scale.x(start), 0), width);

    const clampOffset = (): void => {
        const half = height / 2;
        const out = (d: number): number => (d ? d + rowGap + margin - half : 0);
        const up = Math.max(0, ...everything().map((s) => out(s.up)));
        const down = Math.max(0, ...everything().map((s) => out(s.down)));
        offset = Math.min(Math.max(offset, -down), up);
    };

    const resize = (): void => {
        const dpr = window.devicePixelRatio || 1;
        shrink = phone.matches ? phoneSize : 1;
        width = canvas.clientWidth / shrink;
        height = canvas.clientHeight / shrink;
        canvas.width = Math.round(canvas.clientWidth * dpr);
        canvas.height = Math.round(canvas.clientHeight * dpr);
        ctx.setTransform(dpr * shrink, 0, 0, dpr * shrink, 0, 0);
        // the row budget follows the height, and so does the room for branches
        for (const side of ['above', 'below'] as const) {
            const had = lines[side].length > 0;
            const tracks = tracksOf(given[side].lines);
            if (
                had !==
                (tracks.size > 0 && roomFor(Math.max(...tracks.values()) + 1))
            )
                share(side);
        }
        for (const s of everything()) s.level = NaN;
    };

    /** the slot an entry's drawn in, and so the line it sits on */
    const slotOf = (e: Event): Slot | undefined =>
        everything().find((s) => s.events.includes(e));

    /** each branch's line: out of the main line in a curve, or from a round cap; along its own
     * level; then back in, or to a cap it fades into. Faint, like all it holds */
    const branchLines = (c: CanvasRenderingContext2D): void => {
        const y0 = Math.round(middle()) + 0.5;
        c.save();
        c.lineWidth = 1.5;
        c.lineCap = 'round';
        for (const s of [...lines.above, ...lines.below]) {
            const l = s.line!;
            const k = seen(l, scale.perYear);
            if (!k) continue;
            c.globalAlpha = branchFade * k;
            const y = y0 + s.at;
            const a = scale.x(l.from);
            const bend = bendOf(l, scale.perYear);
            const b = l.until === undefined ? width + bend : scale.x(l.until);
            if (b < 0 || a > width) continue;
            c.strokeStyle = ink.soft;
            c.beginPath();
            if (l.splits) {
                c.moveTo(a, y0);
                c.bezierCurveTo(a + bend / 2, y0, a + bend / 2, y, a + bend, y);
            } else c.moveTo(a, y);
            if (l.remerges && l.until !== undefined) {
                c.lineTo(b - bend, y);
                c.bezierCurveTo(b - bend / 2, y, b - bend / 2, y0, b, y0);
            } else {
                c.lineTo(b, y);
                if (l.until !== undefined) {
                    const fade = c.createLinearGradient(b - 24, 0, b, 0);
                    fade.addColorStop(0, ink.soft);
                    fade.addColorStop(1, alpha(ink.soft, 0.2));
                    c.strokeStyle = fade;
                }
            }
            c.stroke();
        }
        c.restore();
    };

    /** where a branch's line runs at x on screen: on its own level, on a curve to or from the
     * main line, or on the main line itself before it splits off */
    const lineAt = (s: Slot, x: number): number => {
        const l = s.line!;
        const y0 = Math.round(middle()) + 0.5;
        const y = y0 + s.at;
        const bend = bendOf(l, scale.perYear);
        const a = scale.x(l.from);
        const b = l.until === undefined ? Infinity : scale.x(l.until);
        const bent = (p: number): number => {
            // the curve's x and y as it runs, its handles both halfway along
            const along = (t: number): number =>
                1.5 * t * (1 - t) ** 2 + 1.5 * t * t * (1 - t) + t ** 3;
            let [lo, hi] = [0, 1];
            for (let i = 0; i < 20; i++) {
                const t = (lo + hi) / 2;
                if (along(t) < p) lo = t;
                else hi = t;
            }
            const t = (lo + hi) / 2;
            return y0 + (y - y0) * (3 * t * t * (1 - t) + t ** 3);
        };
        if (l.splits && x < a + bend) return x <= a ? y0 : bent((x - a) / bend);
        if (l.remerges && x > b - bend)
            return x >= b ? y0 : bent((b - x) / bend);
        return y;
    };

    /** each branch's title, and the main line's name beside it, each written into a break in its
     * own line just past the split, and kept in sight while the branch is. The branch's is
     * faint, like all it holds */
    const branchTitles = (): void => {
        ctx.font = headFont;
        ctx.textBaseline = 'middle';
        /** a name in a break in a line, from a to b on screen, at a strength */
        const inline = (
            name: string,
            a: number,
            b: number,
            y: number,
            strength: number,
            k: number,
        ): void => {
            const text = name.toUpperCase();
            const w = measure(text, headFont);
            const x = Math.min(
                Math.max(a + headGap, edge),
                b - w - headGap,
                width - edge - w,
            );
            if (x < a) return;
            ctx.globalAlpha = k;
            ctx.fillStyle = ink.paper;
            ctx.fillRect(x - 6, y - 6, w + 12, 12);
            ctx.globalAlpha = k * strength;
            ctx.fillStyle = ink.soft;
            ctx.fillText(text, x, y);
            ctx.globalAlpha = 1;
        };
        for (const s of [...lines.above, ...lines.below]) {
            const l = s.line!;
            const k = seen(l, scale.perYear);
            if (!k) continue;
            const bend = bendOf(l, scale.perYear);
            const a = scale.x(l.from) + (l.splits ? bend : 0);
            const b = l.until === undefined ? width : scale.x(l.until);
            const y0 = Math.round(middle()) + 0.5;
            if (l.main) inline(l.main, a, b, y0, 1, k);
            inline(
                l.title,
                a,
                b - (l.remerges ? bend : 0),
                y0 + s.at,
                branchFade,
                k,
            );
        }
    };

    const eraInk = (r: Era): string =>
        r.hue === undefined ? ink.ink : ink.pair[r.hue];

    const line = (): void => {
        const y = Math.round(middle()) + 0.5;
        // the era under the pointer, tinted along the line; a tall tick where each begins
        if (pointed) {
            const a = Math.max(scale.x(pointed.from), startX());
            const b = Math.min(scale.x(pointed.until), width);
            ctx.fillStyle = alpha(eraInk(pointed), 0.2);
            const { side } = pointed;
            if (b > a)
                ctx.fillRect(a, side === 1 ? y : y - 4, b - a, side ? 4 : 8);
        }
        ctx.lineWidth = 1;
        for (const r of eras) {
            const x = scale.x(r.from);
            if (x < startX() || x > width) continue;
            ctx.strokeStyle = eraInk(r);
            ctx.beginPath();
            ctx.moveTo(Math.round(x) + 0.5, r.side === 1 ? y : y - 11);
            ctx.lineTo(Math.round(x) + 0.5, r.side === -1 ? y : y + 11);
            ctx.stroke();
        }
        ctx.strokeStyle = ink.soft;
        ctx.lineWidth = 1.5;
        // solid where time runs to scale, dotted where deep time is squeezed, and past today
        // into what's still to come
        const first = startX();
        const deep = Math.min(Math.max(scale.x(place(deepFrom)), first), width);
        const now = Math.min(Math.max(scale.x(place(today)), deep), width);
        ctx.beginPath();
        ctx.moveTo(deep, y);
        ctx.lineTo(now, y);
        ctx.stroke();
        ctx.setLineDash([1.5, 4]);
        ctx.beginPath();
        ctx.moveTo(first, y);
        ctx.lineTo(deep, y);
        ctx.moveTo(now, y);
        ctx.lineTo(Math.min(scale.x(place(today)) + toCome, width), y);
        // and dotted through each fold
        for (const { from, until } of folded()) {
            const a = Math.max(scale.x(from), first);
            const b = Math.min(scale.x(until), width);
            if (b <= a) continue;
            ctx.fillStyle = ink.paper;
            ctx.fillRect(a, y - 2, b - a, 4);
            ctx.moveTo(a, y);
            ctx.lineTo(b, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const t of ticks(view, width, 110)) {
            if (!t.major) continue;
            const x = Math.round(scale.x(t.year)) + 0.5;
            if (x < startX() || x > width) continue;
            ctx.moveTo(x, y - 4);
            ctx.lineTo(x, y + 4);
        }
        ctx.stroke();
    };

    /** the years, just under the line, beneath its notches. Drawn last, each on a veil
     * that turns the stems passing under it translucent */
    const years = (): void => {
        const y = Math.round(middle()) + yearDrop;
        const veil = alpha(ink.paper, 0.75);
        ctx.font = `400 11px ${sans}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        for (const t of ticks(view, width, 110)) {
            const x = scale.x(t.year);
            if (x < (start === undefined ? -60 : startX()) || x > width + 60)
                continue;
            const w = measure(t.label, ctx.font);
            ctx.fillStyle = veil;
            ctx.fillRect(x - w / 2 - 3, y - 7, w + 6, 14);
            ctx.fillStyle = t.major ? ink.ink : ink.soft;
            ctx.fillText(t.label, x, y);
        }
        // each era's name under the years, or just above the line, at its left, kept in sight
        // while it's on screen
        ctx.textAlign = 'left';
        ctx.font = headFont;
        for (const r of eras) {
            const a = scale.x(r.from);
            const b = scale.x(r.until);
            const title = r.title.toUpperCase();
            const w = measure(title, headFont);
            const x = Math.min(Math.max(a + 6, startX() + edge), b - w - 6);
            if (x < a || x > width) continue;
            const at =
                r.side === -1 ? Math.round(middle()) - eraRise : y + eraDrop;
            ctx.fillStyle = veil;
            ctx.fillRect(x - 3, at - 7, w + 6, 14);
            ctx.fillStyle =
                r === pointed
                    ? eraInk(r)
                    : r.hue === undefined
                      ? alpha(ink.soft, 0.55)
                      : alpha(eraInk(r), 0.75);
            ctx.fillText(title, x, at);
        }
        ctx.textAlign = 'center';
        ctx.font = `400 11px ${sans}`;
        for (const { from, until, years } of folded()) {
            const x = (scale.x(from) + scale.x(until)) / 2;
            if (
                (until - from) * scale.perYear < 90 ||
                x < startX() ||
                x > width
            )
                continue;
            const label = `${(Math.round(years / 100) * 100).toLocaleString('en-GB')} years`;
            const w = measure(label, ctx.font);
            ctx.fillStyle = veil;
            ctx.fillRect(x - w / 2 - 3, y - 7, w + 6, 14);
            ctx.fillStyle = ink.soft;
            ctx.fillText(label, x, y);
        }
        ctx.textAlign = 'left';
    };

    /** each milestone's height: the lowest, from its own upwards, where its pennant and title sit
     * clear of every label, title, card, branch and milestone before it, from the left. It rises
     * but never sinks below its own; with none clear, it keeps its own and the labels over it
     * fade it. True while any still eases */
    const fly = (): boolean => {
        const y0 = Math.round(middle());
        const boxes: [number, number, number, number][] = painted().map(
            (h): [number, number, number, number] => [
                h.x0 - 4,
                h.y0 - 4,
                h.x1 + 4,
                h.y1 + 4,
            ],
        );
        for (const s of lines.above) {
            if (!seen(s.line!, scale.perYear)) continue;
            const y = y0 + s.at;
            boxes.push([
                scale.x(s.line!.from),
                y - 22,
                s.line!.until === undefined ? width : scale.x(s.line!.until),
                y + 22,
            ]);
        }
        const tries: number[] = [];
        const own = y0 - flagNear;
        for (let y = own; y >= flagInset; y -= flagRow) tries.push(y);
        if (!tries.length) tries.push(Math.max(flagInset, own));
        let moving = false;
        const laid = poles().sort((a, b) => a.x - b.x);
        for (const f of laid) {
            const [a, b] = [f.x - 4, f.x + measure(f.title, flagFont) + 22];
            const clear = (y: number): boolean =>
                boxes.every(
                    ([x0, top, x1, y1]) =>
                        b < x0 || a > x1 || y + 4 < top || y - 12 > y1,
                );
            const goal = tries.find(clear) ?? tries[0]!;
            boxes.push([a, goal - 12, b, goal + 4]);
            const key = f.key;
            const now = flown.get(key);
            const next =
                now === undefined || !ink.slow || Math.abs(goal - now) < 0.5
                    ? goal
                    : now + (goal - now) * 0.2;
            if (next !== goal) moving = true;
            flown.set(key, next);
        }
        for (const key of flown.keys())
            if (!laid.some((f) => f.key === key)) flown.delete(key);
        return moving;
    };

    /** every milestone and where it stands across the screen: the lens's, and today. Keys have
     * a space, so none matches an entry's id */
    const poles = (): {
        key: string;
        title: string;
        x: number;
        t?: Target;
        e?: Event;
    }[] => {
        const now = scale.x(place(today));
        return [
            ...flags.map((f) => ({
                key: f.e?.id ?? ' yet',
                title: f.title,
                x: f.e ? scale.x(spot(f.e)) : now + yetAt,
                t: f.flag?.description
                    ? { milestone: f }
                    : f.e
                      ? { e: f.e }
                      : f.span && { span: f.span },
                e: f.e,
            })),
            { key: ' today', title: 'Today', x: now },
        ].map((f) => ({ ...f, x: Math.round(f.x) + 0.5 }));
    };

    /** the lens's milestones: dashed scarlet poles up from the line, each flying a pennant and
     * its title at its height, the lowest of all. One that opens something glows under the
     * pointer */
    const milestones = (c: CanvasRenderingContext2D): void => {
        const y0 = Math.round(middle());
        c.font = flagFont;
        c.textBaseline = 'middle';
        flagHits = [];
        for (const f of poles()) {
            const w = measure(f.title, flagFont) + 16;
            const y = flown.get(f.key) ?? y0 - flagNear;
            if (f.x < -w || f.x > width + w) continue;
            const glow =
                !!f.t &&
                (lit === f.key ||
                    marked === f.key ||
                    (!!f.e && hovered === f.e));
            if (f.t)
                flagHits.push({
                    t: f.t,
                    key: f.key,
                    x0: f.x - 4,
                    y0: y - 12,
                    x1: f.x + w,
                    y1: y + 4,
                });
            c.shadowColor = ink.scarlet;
            c.shadowBlur = glow ? 12 : 0;

            c.globalAlpha = glow ? 0.9 : poleFade;
            c.strokeStyle = ink.scarlet;
            c.lineWidth = 1;
            c.setLineDash([3, 4]);
            c.beginPath();
            // the pole's far end, where a small pennant flies
            const far = y - 7;
            const mid = (far + y) / 2;
            c.moveTo(f.x, y0);
            c.lineTo(f.x, far);
            c.stroke();
            c.setLineDash([]);
            c.globalAlpha = glow ? 1 : flagFade;
            c.fillStyle = ink.scarlet;
            c.beginPath();
            c.moveTo(f.x, far);
            c.lineTo(f.x + 9, mid);
            c.lineTo(f.x, y);
            c.closePath();
            c.fill();
            c.fillText(f.title, f.x + 14, mid);
        }
        c.shadowBlur = 0;
        c.globalAlpha = 1;
    };

    /** the hits where something is drawn */
    const painted = (): Hit[] => hits.filter((h) => !h.bare);

    /** paint something under everything already drawn: drawn apart, faded wherever a label,
     * card or title sits, then slipped beneath. Veils already drawn, like the years', show it
     * through only faintly. Over the labels `atop` picks, it lies on top instead */
    const beneath = (
        paint: (c: CanvasRenderingContext2D) => void,
        hidden: number,
        under: (t: Target) => boolean = () => true,
        atop: (t: Target) => boolean = () => false,
    ): void => {
        const dpr = canvas.width / (width || 1);
        if (back.width !== canvas.width || back.height !== canvas.height) {
            back.width = canvas.width;
            back.height = canvas.height;
        }
        const b = back.getContext('2d')!;
        b.setTransform(dpr, 0, 0, dpr, 0, 0);
        const box = (h: Hit): void =>
            b.roundRect(
                h.x0 - 3,
                h.y0 - 2,
                h.x1 - h.x0 + 6,
                h.y1 - h.y0 + 4,
                6,
            );
        b.fillStyle = '#000';
        const over = painted().filter((h) => atop(h.t));
        if (over.length) {
            b.clearRect(0, 0, width, height);
            paint(b);
            b.globalCompositeOperation = 'destination-in';
            b.beginPath();
            over.forEach(box);
            b.fill();
            b.globalCompositeOperation = 'source-over';
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(back, 0, 0);
            ctx.restore();
        }
        b.clearRect(0, 0, width, height);
        paint(b);
        b.globalCompositeOperation = 'destination-out';
        for (const h of painted()) {
            if (!under(h.t) && !atop(h.t)) continue;
            b.globalAlpha = atop(h.t) ? 1 : hidden;
            b.beginPath();
            box(h);
            b.fill();
        }
        b.globalCompositeOperation = 'source-over';
        b.globalAlpha = 1;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.drawImage(back, 0, 0);
        ctx.restore();
    };

    /** an arc lights with its milestone, either end, or itself */
    const shining = (a: Arc): boolean =>
        a.id === arcOn ||
        a.id === arcMarked ||
        a.key === lit ||
        a.key === marked ||
        [focused, hovered].some((e) => !!e && (e === a.from || e === a.to));

    /** which way each arc bows, -1 up or 1 down: out on its own timeline's side, or with both
     * sides its own, each covenant's longest up, its next down and so on, so they spread */
    const ways = (): Map<string, number> => {
        const long = (a: Arc): number =>
            Math.abs((a.to ? dotYear(a.to) : place(today)) - dotYear(a.from));
        // each covenant's own, so they spread when it lights, and none moves as others do
        const turns = new Map<string, number>();
        const m = new Map<string, number>();
        for (const a of [...arcs].sort((a, b) => long(b) - long(a))) {
            const s = slotOf(a.from);
            if (!s) continue;
            const sides = sidesOf(s).length > 1 ? [-1, 1] : [s.home];
            const n = turns.get(a.key) ?? 0;
            turns.set(a.key, n + 1);
            m.set(a.id, sides[n % sides.length]!);
        }
        return m;
    };

    /** where a loose end floats, its tag's left edge: past today, out on its arc's side, the
     * first nearest the line */
    const loose = (a: Arc, way: Map<string, number>): [number, number] => {
        const d = way.get(a.id) ?? -1;
        const i = arcs
            .filter((x) => !x.to && (way.get(x.id) ?? -1) === d)
            .indexOf(a);
        return [
            scale.x(place(today)) + looseAt,
            Math.min(
                height - 16,
                Math.max(16, middle() + d * (looseLow + i * looseRow)),
            ),
        ];
    };

    /** an arc's ends and the pulls between: out from where it's made and over, then back to
     * where it's kept, or on sideways into a loose end's tag. The further apart, the further
     * out, but slowly */
    const bow = (
        a: Arc,
        way: Map<string, number> = ways(),
    ): [number, number][] | undefined => {
        const s = slotOf(a.from);
        const t = a.to && slotOf(a.to);
        if (!s || (a.to && !t)) return undefined;
        const d = way.get(a.id) ?? -1;
        const x0 = scale.x(dotYear(a.from));
        const y0 = middle() + s.at;
        const [x1, y1] = a.to
            ? [scale.x(dotYear(a.to)), middle() + (t ? t.at : 0)]
            : loose(a, way);
        const room = Math.max(
            d < 0 ? Math.min(y0, y1) - 16 : height - Math.max(y0, y1) - 16,
            20,
        );
        const h = Math.min(
            room,
            rise.get(a.id) ?? 18 + 30 * Math.log1p(Math.abs(x1 - x0) / 60),
        );
        const k = (d * h * 4) / 3;
        if (a.to)
            return [
                [x0, y0],
                [x0, y0 + k],
                [x1, y1 + k],
                [x1, y1],
            ];
        const lean = Math.min(160, Math.abs(x1 - x0) * 0.35);
        return [
            [x0, y0],
            [x0, d < 0 ? Math.min(y0 + k, y1) : Math.max(y0 + k, y1)],
            [x1 - lean, y1],
            [x1, y1],
        ];
    };
    /** how far out each arc stands at its peak, easing towards the height nearest its own where
     * its name, were it shown, would clear every other arc's name; true while any still eases */
    const rise = new Map<string, number>();
    const raise = (): boolean => {
        const way = ways();
        const taken: [number, number, number, number][] = [];
        let moving = false;
        const long = (a: Arc): number =>
            a.to ? Math.abs(dotYear(a.to) - dotYear(a.from)) : Infinity;
        // the shortest choose first: they have the least room to move
        for (const a of [...arcs].sort((a, b) => long(a) - long(b))) {
            const s = slotOf(a.from);
            const t = a.to && slotOf(a.to);
            if (!a.to || !a.title || !s || !t) {
                rise.delete(a.id);
                continue;
            }
            const d = way.get(a.id) ?? -1;
            const [x0, x1] = [scale.x(dotYear(a.from)), scale.x(dotYear(a.to))];
            const [y0, y1] = [middle() + s.at, middle() + t.at];
            const room = Math.max(
                d < 0 ? Math.min(y0, y1) - 16 : height - Math.max(y0, y1) - 16,
                20,
            );
            const own = Math.min(
                room,
                18 + 30 * Math.log1p(Math.abs(x1 - x0) / 60),
            );
            const w = measure(a.title, peakFont) + 8;
            const mid = (x0 + x1) / 2;
            // its name's box beyond the peak, at a height
            const box = (h: number): [number, number, number, number] => {
                const y = (y0 + y1) / 2 + d * (h + 5);
                return [
                    mid - w / 2,
                    d < 0 ? y - 15 : y,
                    mid + w / 2,
                    d < 0 ? y : y + 15,
                ];
            };
            const clear = ([a0, b0, a1, b1]: number[]): boolean =>
                taken.every(
                    ([c0, d0, c1, d1]) =>
                        a1! < c0 || a0! > c1 || b1! < d0 || b0! > d1,
                );
            let goal = own;
            if (!clear(box(own)))
                for (let i = 1; i < 40; i++) {
                    const h =
                        own + Math.ceil(i / 2) * riseStep * (i % 2 ? 1 : -1);
                    if (h < riseLeast || h > room) continue;
                    if (clear(box(h))) {
                        goal = h;
                        break;
                    }
                }
            taken.push(box(goal));
            const now = rise.get(a.id);
            const next =
                now === undefined || !ink.slow || Math.abs(goal - now) < 0.5
                    ? goal
                    : now + (goal - now) * 0.2;
            if (next !== goal) moving = true;
            rise.set(a.id, next);
        }
        return moving;
    };

    /** points along an arc */
    const along = (
        a: Arc,
        n = 64,
        way: Map<string, number> = ways(),
    ): [number, number][] => {
        const b = bow(a, way);
        if (!b) return [];
        const [p0, p1, p2, p3] = b as [
            [number, number],
            [number, number],
            [number, number],
            [number, number],
        ];
        return Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n;
            const u = 1 - t;
            const w = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3] as const;
            return [
                w[0] * p0[0] + w[1] * p1[0] + w[2] * p2[0] + w[3] * p3[0],
                w[0] * p0[1] + w[1] * p1[1] + w[2] * p2[1] + w[3] * p3[1],
            ];
        });
    };

    /** the promises: unlit, faint and unnamed, a loose end stopping at a ring; lit, each drawn
     * out in scarlet from where it's made, named at its furthest out, a loose end in its tag.
     * Lines passing under a name or a tag fade */
    const bows = (c: CanvasRenderingContext2D, lit: boolean): void => {
        const way = ways();
        const any = arcs.some(shining);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        const trace = (pts: [number, number][]): void => {
            c.beginPath();
            pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
            c.stroke();
        };
        /** the names to write once every line is down */
        const names: { a: Arc; x: number; y: number; d: number; k: number }[] =
            [];
        for (const a of arcs.filter((a) => shining(a) === lit)) {
            const pts = along(a, 64, way);
            const xs = pts.map((p) => p[0]);
            if (
                !pts.length ||
                Math.max(...xs) < -8 ||
                Math.min(...xs) > width + 8
            )
                continue;
            c.globalAlpha = !lit && any ? arcAside : arcRest;
            c.strokeStyle = ink.soft;
            c.lineWidth = 1;
            trace(pts);
            if (!lit) {
                if (!a.to) {
                    const [x, y] = pts.at(-1)!;
                    c.beginPath();
                    c.arc(x + 3, y, 3, 0, Math.PI * 2);
                    c.stroke();
                }
                continue;
            }
            const k = out.get(a.id) ?? 0;
            const reach = easeBoth(k) * (pts.length - 1);
            const whole = Math.floor(reach);
            const part = pts.slice(0, whole + 1);
            const [p, q] = [pts[whole], pts[whole + 1]];
            if (p && q)
                part.push([
                    mix(p[0], q[0], reach - whole),
                    mix(p[1], q[1], reach - whole),
                ]);
            c.globalAlpha = 1;
            c.strokeStyle = ink.scarlet;
            c.lineWidth = 1.5;
            trace(part);
            if (!a.to || !a.title || k < peakFrom) continue;
            const d = way.get(a.id) ?? -1;
            const [x, y] = pts.reduce((m, p) => (d * p[1] > d * m[1] ? p : m));
            names.push({ a, x, y: y + d * 5, d, k });
            // a click on its name opens it, as on the arc
            const w = measure(a.title, peakFont) / 2 + 4;
            tagHits.push({
                a,
                x0: x - w,
                y0: d < 0 ? y + d * 5 - 16 : y + d * 5,
                x1: x + w,
                y1: d < 0 ? y + d * 5 : y + d * 5 + 16,
            });
        }
        const tags = (lit ? arcs.filter(shining) : []).flatMap((a) => {
            if (a.to || !a.title || !bow(a, way)) return [];
            const [x, y] = loose(a, way);
            const w = measure(a.title, tagFont) + 16;
            if (x > width || x + w < 0) return [];
            tagHits.push({ a, x0: x, y0: y - 11, x1: x + w, y1: y + 11 });
            return [{ a, x, y, w }];
        });

        // the lines under every name and tag fade, the lit ones' and the rest's
        c.save();
        c.globalCompositeOperation = 'destination-out';
        c.globalAlpha = arcHidden;
        c.fillStyle = '#000';
        for (const h of tagHits) {
            c.beginPath();
            c.roundRect(
                h.x0 - 2,
                h.y0 - 1,
                h.x1 - h.x0 + 4,
                h.y1 - h.y0 + 2,
                6,
            );
            c.fill();
        }
        c.restore();

        c.font = peakFont;
        c.textAlign = 'center';
        c.fillStyle = ink.scarlet;
        for (const n of names) {
            c.globalAlpha = (n.k - peakFrom) / (1 - peakFrom);
            c.textBaseline = n.d < 0 ? 'bottom' : 'top';
            c.fillText(n.a.title!, n.x, n.y);
        }
        c.textAlign = 'left';
        c.font = tagFont;
        c.textBaseline = 'middle';
        for (const { a, x, y, w } of tags) {
            // scarlet once its thread has drawn out to it
            const there = (out.get(a.id) ?? 0) >= 1;
            c.globalAlpha = 1;
            c.beginPath();
            c.roundRect(x, y - 11, w, 22, 11);
            c.fillStyle = ink.paper;
            c.fill();
            c.strokeStyle = there ? ink.scarlet : ink.soft;
            c.lineWidth = 1;
            c.stroke();
            c.fillStyle = there ? ink.scarlet : ink.soft;
            c.fillText(a.title!, x + 8, y + 0.5);
        }
        c.globalAlpha = 1;
    };

    /** the arc at a point, its loose end's tag or its thread, if any: the last drawn first */
    const arcAt = (x: number, y: number): Arc | undefined => {
        const way = ways();
        return (
            tagHits.find(
                (h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1,
            )?.a ??
            [...arcs.filter((a) => !shining(a)), ...arcs.filter(shining)]
                .reverse()
                .find((a) =>
                    along(a, 48, way).some(([px, py], i, pts) => {
                        const q = pts[i + 1];
                        if (!q) return false;
                        const [dx, dy] = [q[0] - px, q[1] - py];
                        const k = Math.max(
                            0,
                            Math.min(
                                1,
                                ((x - px) * dx + (y - py) * dy) /
                                    (dx * dx + dy * dy || 1),
                            ),
                        );
                        return (
                            Math.hypot(x - (px + k * dx), y - (py + k * dy)) <
                            arcReach
                        );
                    }),
                )
        );
    };

    /** the milestone at a point that opens something, if any */
    const flagAt = (
        x: number,
        y: number,
    ): (Hit & { key: string }) | undefined =>
        flagHits.find((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1);

    /** the milestones, placed and slipped under everything; true while any still eases */
    const under = (): boolean => {
        // nothing to paint until the canvas has a size
        if (!canvas.width || !canvas.height) return false;
        const moving = fly();
        beneath(milestones, flagHidden);
        return moving;
    };

    /** the stops in sight to thread, where their dots sit */
    const knots = (): { e: Event; x: number; y: number }[] =>
        thread.flatMap((e) => {
            const s = slotOf(e);
            return s ? [{ e, x: scale.x(dotYear(e)), y: middle() + s.at }] : [];
        });
    /** how far either side of where it began the thread has been drawn */
    const drawnTo = (): [from: number, until: number] => {
        const x = scale.x(origin);
        const r = easeBoth(drawn) * Math.max(Math.abs(x), Math.abs(width - x));
        return drawn < 1 ? [x - r, x + r] : [0, width];
    };
    /** a followed thread, looping over the line from stop to stop */
    const stitches = (c: CanvasRenderingContext2D): void => {
        const list = knots();
        const [a, b] = drawnTo();
        c.save();
        c.beginPath();
        c.rect(a, 0, b - a, height);
        c.clip();
        c.beginPath();
        list.forEach((p, i) => {
            const q = list[i + 1];
            if (!q) return;
            if (Math.max(p.x, q.x) < 0 || Math.min(p.x, q.x) > width) return;
            const far = q.x - p.x;
            const high = Math.min(84, 14 + Math.abs(far) * 0.16);
            const lean = Math.max(-120, Math.min(120, far * 0.4));
            c.moveTo(p.x, p.y);
            c.bezierCurveTo(
                p.x + lean,
                p.y - high,
                q.x - lean,
                q.y - high,
                q.x,
                q.y,
            );
        });
        c.globalAlpha = hush;
        c.strokeStyle = ink.scarlet;
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.stroke();
        c.restore();
    };
    /** its knots, over the dots, each a way to its entry */
    const tied = (): void => {
        const [a, b] = drawnTo();
        for (const { e, x, y } of knots()) {
            if (x < Math.max(a, -8) || x > Math.min(b, width + 8)) continue;
            ctx.globalAlpha = hush;
            ctx.fillStyle = ink.scarlet;
            ctx.strokeStyle = ink.paper;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x, y, e === focused ? 6 : 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.globalAlpha = 1;
            hits.push({ t: { e }, x0: x - 8, y0: y - 8, x1: x + 8, y1: y + 8 });
        }
    };

    /** a picked event's span, a bar along the line, and how uncertain its date is, dots above it */
    const range = (e: Event, strong: boolean): void => {
        if (e.back !== undefined) return;
        const w = e.when;
        const y = Math.round(middle() + (slotOf(e)?.at ?? 0)) + 0.5;
        const colour = strong ? ink.scarlet : ink.ink;
        const bar = (a: number, b: number, style: string): void => {
            ctx.strokeStyle = style;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(a, y);
            ctx.lineTo(Math.max(b, a + 2), y);
            ctx.stroke();
            ctx.lineCap = 'butt';
        };
        /** how far off the date could be: dots just above the line, capped at each end, never
         * mistaken for a bar of time that passed */
        const whisker = (a: number, b: number): void => {
            if (b - a < 8) return;
            const up = y - whiskerRise;
            const [from, until] = [Math.max(a, -8), Math.min(b, width + 8)];
            if (from > until) return;
            ctx.save();
            ctx.strokeStyle = alpha(colour, 0.8);
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.setLineDash([0, 5]);
            ctx.beginPath();
            ctx.moveTo(from, up);
            ctx.lineTo(until, up);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (const end of [a, b])
                if (end === from || end === until) {
                    ctx.moveTo(end, up - 4);
                    ctx.lineTo(end, up + 4);
                }
            ctx.stroke();
            ctx.restore();
        };
        const x = (year: number): number => scale.x(place(year));
        if (w.earliest !== undefined || w.latest !== undefined)
            whisker(
                x(w.earliest ?? w.at),
                x((w.latest ?? w.until ?? w.at) + 1),
            );
        // a collection's runs over its parts, as its band does
        const holder = everything().find((s) => s.parts.has(e.id));
        if (holder && !e.hides) {
            const r = reach(e, within(holder, e.id));
            bar(scale.x(r.from), scale.x(r.until), colour);
        } else if (w.until !== undefined) bar(x(w.at), x(w.until), colour);
    };

    /** up from the line, swinging across to the label's column, then a hook into the text. A
     * card's stem runs on to the card's title, hooking towards whichever side the card is on */
    const stemPath = (it: Item, y0: number, f?: Frame): void => {
        const dir = it.n.dir;
        const mid = y0 + (dir * swing) / 2;
        // never back past the swing, wherever a card ends up
        const turn = y0 + dir * (swing + 6);
        const end =
            dir < 0
                ? Math.min(f?.row ?? it.y, turn)
                : Math.max(f?.row ?? it.y, turn);
        const side = f?.side ?? 1;
        ctx.moveTo(it.x, y0);
        ctx.bezierCurveTo(it.x, mid, it.tx, mid, it.tx, y0 + dir * swing);
        ctx.lineTo(it.tx, end - dir * 6);
        ctx.quadraticCurveTo(it.tx, end, it.tx + side * 6, end);
    };

    /** a period too short on screen to see */
    const short = (e: Event | undefined): boolean => {
        if (!e?.period || !everything().some((s) => s.parts.has(e.id)))
            return false;
        const r = reach(e, []);
        return span(r) * scale.perYear < bar;
    };
    /** an event's dot, or a short period's bar */
    const dotPath = (x: number, y0: number, m?: Mark): void => {
        if (short(m?.e)) {
            ctx.roundRect(x - bar / 2, y0 - 3, bar, 6, 3);
            return;
        }
        ctx.moveTo(x + 3, y0);
        ctx.arc(x, y0, 3, 0, Math.PI * 2);
    };

    /** the ring round a collection's dot */
    const ring = (x: number, y: number, colour: string): void => {
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, 6.5, 0, Math.PI * 2);
        ctx.stroke();
    };

    /** the stack of cards round a shut collection's label, outlined, the one behind only where
     * it peeks out */
    const stack = (it: Item, edge: string): void => {
        const x = it.tx + textGap - 4;
        const y = it.y - stackHeight / 2;
        const x1 = x + it.w + 4 - stackPeek;
        const y1 = y + stackHeight;
        const [px, px1] = [x + stackPeek, x1 + stackPeek];
        const [py, py1] = [y + stackPeek, y1 + stackPeek];
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, y, x1 - x, stackHeight, 5);
        ctx.moveTo(x1, py);
        ctx.arcTo(px1, py, px1, py1, stackPeek);
        ctx.arcTo(px1, py1, px, py1, 5);
        ctx.arcTo(px, py1, px, y1, stackPeek);
        ctx.lineTo(px, y1);
        ctx.stroke();
    };

    /** a label's text, a collection's on its stack with how many it holds */
    const write = (it: Item, lit: boolean): void => {
        const { m } = it.n;
        const x = it.tx + inset(m);
        if (m.held) stack(it, lit ? ink.ink : blend(ink.rule, ink.soft, 0.5));
        ctx.textBaseline = 'middle';
        ctx.font = m.font;
        ctx.fillStyle = m.e && lit ? ink.ink : inkOf(m);
        ctx.fillText(m.title, x, it.y);
        if (!m.held) return;
        const past = x + measure(m.title, m.font) + 8;
        ctx.font = crowdFont;
        ctx.fillStyle = ink.soft;
        ctx.fillText(`${m.held}`, past, it.y);
    };

    const hollow = (m: Mark): boolean =>
        !m.e ||
        !!m.e.when.rough ||
        !!m.e.when.disputed ||
        m.e.back !== undefined;
    /** an undated entry has no stem: it hovers by its label, trailing the line a little */
    const floats = (m: Mark): boolean => m.e?.back !== undefined;

    /** a disputed or undated entry's stem is dashed */
    const disputed = (m: Mark): boolean =>
        !!m.e?.when.disputed || m.e?.back !== undefined;

    const hitOf = (it: Item): void => {
        const m = it.n.m;
        hits.push({
            t: m.e ? { e: m.e } : { years: m.crowd! },
            x0: it.tx - 4,
            y0: it.y - 11,
            x1: it.tx + textGap + it.w + 4,
            y1: it.y + 11,
        });
    };

    /** how far an event's card has opened, 0 to 1, and how much of its stem is drawn */
    const opening = (e: Event | undefined): [card: number, stem: number] => {
        const now = performance.now();
        if (e && e === focused) {
            const p = ink.slow ? Math.min((now - opened) / ink.slow, 1) : 1;
            return [easeOut(p), easeOut(Math.min(p / 0.6, 1))];
        }
        // folding away runs the same road back, easing out of the card and into the label
        if (e && e === leaving) {
            const p = ink.slow
                ? Math.min((now - left) / ((ink.slow * 2) / 3), 1)
                : 1;
            if (p >= 1) leaving = undefined;
            return [leftFrom * (1 - easeBoth(p)), 1];
        }
        return [0, 1];
    };

    /** a card still opening or folding away */
    const busy = (): boolean => {
        const now = performance.now();
        return now - opened < ink.slow || (!!leaving && now - left < ink.slow);
    };

    /** where a card sits when fully open. It grows away from the line, its near edge where the
     * label's was, kept clear of what sits on the line and inside the screen; and it turns to the
     * stem's left when there's no room on its right */
    const seat = (
        it: Item,
        e: Event,
        y0: number,
    ): { left: number; top: number; w: number } => {
        const above = it.n.dir < 0;
        const w =
            Math.max(
                measure(it.n.m.title, pickedFont),
                measure(subline(e), dateFont),
            ) +
            cardPad * 2;
        const right = it.tx + cardGap;
        const left =
            right + w > width - edge && it.tx - cardGap - w >= edge
                ? it.tx - cardGap - w
                : right;
        let top = above ? it.y + cardNear - cardHeight : it.y - cardNear;
        const room = Math.max(
            ...everything().map((s) => s.room + Math.max(s.drop, s.lift)),
        );
        top = above
            ? Math.min(top, y0 - clearAbove - room - cardHeight)
            : Math.max(top, y0 + clearBelow + room);
        top = Math.max(
            cardMargin,
            Math.min(top, height - cardMargin - cardHeight),
        );
        return { left, top, w };
    };

    /** a card partway open: from the label's own size and place to its seat */
    const frameOf = (it: Item, e: Event, k: number, y0: number): Frame => {
        const { n, tx, y } = it;
        const to = seat(it, e, y0);
        const side = to.left < tx ? -1 : 1;
        const small = wide(n.m) + cardPad * 2;
        const top = mix(y - 17, to.top, k);
        return {
            left: mix(
                side < 0 ? to.left + to.w - small : tx + cardGap,
                to.left,
                k,
            ),
            top,
            w: mix(small, to.w, k),
            h: mix(34, cardHeight, k),
            row: top + 17,
            text: mix(tx + inset(n.m), to.left + cardPad, k),
            side,
        };
    };

    /** a card, drawn over everything else: the label grows into a raised card on the panel's
     * surface, its title sliding to full size and its date settling in beneath */
    const card = ({ it, e, k, f }: Card): void => {
        const { n } = it;
        ctx.save();
        // a collection's card keeps another behind it
        if (n.m.held) {
            ctx.globalAlpha = n.a * (1 - k);
            stack(it, blend(ink.rule, ink.soft, 0.5));
            ctx.globalAlpha = n.a * k;
            ctx.fillStyle = ink.card;
            ctx.strokeStyle = ink.rule;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(f.left + 5, f.top + 5, f.w, f.h, cardRound);
            ctx.fill();
            ctx.stroke();
        }
        ctx.globalAlpha = n.a * k;
        ctx.shadowColor = ink.shade;
        ctx.shadowBlur = 24 * k;
        ctx.shadowOffsetY = 8 * k;
        ctx.fillStyle = ink.card;
        ctx.beginPath();
        ctx.roundRect(f.left, f.top, f.w, f.h, cardRound);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.globalAlpha = n.a * k * 0.35;
        ctx.strokeStyle = ink.rule;
        ctx.lineWidth = 1;
        ctx.stroke();

        // the label itself becomes the card's title: one line of text that moves, grows, thickens
        // and takes its colour, so at nothing open it's the label exactly
        ctx.textBaseline = 'middle';
        ctx.translate(f.text, f.row);
        // set at its true size, not scaled: the face's shapes change with size, so only the
        // label's own size matches the label on the last frame
        const size = mix(sizeOf(n.m.e?.rank ?? 2), pickedSize, k);
        const weight = Math.round(mix(parseInt(n.m.font), pickedWeight, k));
        ctx.font = `${weight} ${size}px ${serif}`;
        ctx.fillStyle = blend(inkOf(n.m), ink.title, k);
        ctx.globalAlpha = n.a;
        ctx.fillText(n.m.title, 0, 0);
        ctx.restore();

        const d = Math.max((k - 0.4) / 0.6, 0);
        ctx.font = dateFont;
        ctx.fillStyle = ink.soft;
        ctx.globalAlpha = n.a * d;
        ctx.textBaseline = 'middle';
        ctx.fillText(subline(e), f.text, f.row + mix(10, 20, d));
        ctx.globalAlpha = 1;
        if (k > 0.5)
            hits.push({
                t: { e },
                x0: f.left,
                y0: f.top,
                x1: f.left + f.w,
                y1: f.top + f.h,
            });
    };

    /** one label on its own: fading, hovered or picked, or faint on a branch, whose dot sits on
     * its line at `line` where that's still curving out of the main one, its stem reaching it */
    const drawOne = (it: Item, y0: number, faint: boolean, line = y0): void => {
        const free = floats(it.n.m);
        const { n, x, tx, y } = it;
        // where its dot sits: on its line, or, for one that hovers, at the head of its label
        const [px, py] = free ? [tx, y] : [x, line];
        const e = n.m.e;
        const strong = !!e && e === focused;
        const lit = strong || (!!e && e === hovered);
        const [k, grown] = opening(e);
        // the picked and the folding are drawn as cards from their first frame to their last, so
        // they never jump between a card and a label
        const f =
            e && (e === focused || e === leaving)
                ? frameOf(it, e, k, y0)
                : undefined;
        // a branch's entry comes up to full strength while it's hovered or picked
        const a =
            n.a *
            (faint && !lit && !f ? branchFade : 1) *
            (lit || f || (e && onThread(e)) ? 1 : aside());
        if (free && !f) {
            // the stems it hovers over fade beneath it
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.globalAlpha = stemHidden * n.a;
            ctx.beginPath();
            ctx.roundRect(tx - 5, y - 9, textGap + it.w + 8, 18, 6);
            ctx.fill();
            ctx.restore();
        }
        ctx.globalAlpha = a;
        // a carded event's stem and dot redden as its card opens, and fade back as it folds
        const stem = lit && !strong ? ink.ink : stemInk(n.m);
        ctx.strokeStyle = f
            ? blend(stem, ink.scarlet, k)
            : strong
              ? ink.scarlet
              : stem;
        ctx.lineWidth = f ? mix(1, 1.5, k) : strong ? 1.5 : 1;
        if (disputed(n.m)) ctx.setLineDash([3, 3]);
        else if (grown < 1) {
            // near enough the stem's length, for drawing it up from the dot
            const long = Math.abs((f?.row ?? y) - y0) + Math.abs(tx - x) + 24;
            ctx.setLineDash([long * grown, long]);
        }
        if (!free) {
            ctx.beginPath();
            if (Math.abs(line - y0) > 0.5) {
                ctx.moveTo(x, line);
                ctx.lineTo(x, y0);
            }
            stemPath(it, y0, f);
            ctx.stroke();
        }
        ctx.setLineDash([]);

        const dot = lit && !strong ? ink.ink : dotInk(n.m);
        const colour = f
            ? blend(dot, ink.scarlet, k)
            : strong
              ? ink.scarlet
              : dot;
        ctx.lineWidth = 1;
        ctx.beginPath();
        dotPath(px, py, n.m);
        if (hollow(n.m)) {
            ctx.fillStyle = ink.paper;
            ctx.strokeStyle = colour;
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.fillStyle = colour;
            ctx.fill();
        }
        if (n.m.held) ring(px, py, colour);
        // a ripple from the dot as it's picked
        if (strong && k < 1) {
            ctx.strokeStyle = ink.scarlet;
            ctx.globalAlpha = n.a * (1 - k) * 0.6;
            ctx.beginPath();
            ctx.arc(px, py, mix(4, 18, k), 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = a;
        }

        ctx.textBaseline = 'middle';
        if (e && f) cards.push({ it, e, k, f });
        else write(it, lit);
        ctx.globalAlpha = 1;
        if (n.a > 0.5) hitOf(it);
    };

    /** each collection and period in its lane: a period's band a tint, plain while shut, a
     * collection's a line, gone while shut, the ends coming in as it opens; or, drawn last like
     * the years, an open one's title at the left, kept in sight while the band is. Bands nested in bands go paler with
     * depth; lit only when it's pointed at or picked itself, never for its parts. A title gives way to the titles of open collections within it */
    const brackets = (s: Slot, y0: number, titles: boolean): void => {
        const ly = Math.round(y0) + 0.5;
        const alone = sidesOf(s).length > 1;
        const [top, bottom] = alone ? [-3, 3] : s.home < 0 ? [-6, 0] : [0, 6];
        const down = s.home > 0 && !alone;
        // the eras' names come first: under the years, or just above the line
        const under = named(s, down ? 1 : -1) ? laneTitle : 0;
        // lanes stack out from the line, each title just past its own band; below it, the first
        // title sits under the years, and the second lane starts past it
        const shift = (lane: number): number =>
            !lane
                ? 0
                : down
                  ? 36 + under + laneRoom * (lane - 1)
                  : -under - laneRoom * lane;
        const ty = (lane: number): number =>
            down
                ? lane
                    ? ly + shift(lane) + bottom + 8
                    : ly + 28 + under
                : ly + shift(lane) + top - 8 - (lane ? 0 : under);
        /** the band along the line in its lane, and its ends */
        const band = (
            a: number,
            b: number,
            r: View,
            colour: string,
            lit: boolean,
            lane: number,
            k: number,
            period: boolean,
        ): void => {
            const y = ly + shift(lane);
            // a period is a tint; a collection is a line
            if (period) {
                ctx.fillStyle = alpha(colour, lit ? 0.35 : 0.25);
                ctx.beginPath();
                ctx.roundRect(
                    a,
                    y + top,
                    b - a,
                    bottom - top,
                    (bottom - top) / 2,
                );
                ctx.fill();
            } else {
                ctx.save();
                ctx.strokeStyle = alpha(colour, (lit ? 0.8 : 0.5) * k);
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(a, y + (top + bottom) / 2);
                ctx.lineTo(b, y + (top + bottom) / 2);
                ctx.stroke();
                ctx.restore();
            }
            // its ends come in as it opens
            if (!k) return;
            ctx.strokeStyle = alpha(colour, (lit ? 0.7 : 0.35) * k);
            ctx.beginPath();
            for (const x of [scale.x(r.from), scale.x(r.until)])
                if (x >= a && x <= b) {
                    ctx.moveTo(Math.round(x) + 0.5, y + top - 2);
                    ctx.lineTo(Math.round(x) + 0.5, y + bottom + 2);
                }
            ctx.stroke();
        };
        const shade = (c: string, steps: number): string =>
            blend(c, ink.soft, Math.min(steps * 0.4, 0.8));
        // every one in sight, shut periods as a tint in their lane; how far open each is
        const open = (s.shut ? [] : [...s.parts.keys()]).flatMap((id) => {
            const k = s.grown.get(id) ?? 0;
            const whole = s.events.find((e) => e.id === id);
            if (!whole || whole.hides) return [];
            const r = reach(whole, within(s, id));
            const a = Math.max(scale.x(r.from), startX());
            const b = Math.min(scale.x(r.until), width);
            return b > a
                ? [{ whole, r, a, b, k, depth: wholes(s, whole).length }]
                : [];
        });
        const fade = ctx.globalAlpha;
        open.sort((p, q) => p.depth - q.depth);
        ctx.font = headFont;
        ctx.textBaseline = 'middle';
        for (const { whole, r, a, b, k, depth } of open) {
            const on = whole === focused || whole === hovered;
            const colour = on
                ? ink.scarlet
                : shade(hue(whole) ?? ink.ink, depth);
            // a shut one has no lane of its own: it tints the lane of what holds it
            const lane =
                (s.open.has(whole.id) || s.grown.has(whole.id)
                    ? s.lanes.get(whole.id)
                    : undefined) ??
                Math.max(
                    0,
                    ...wholes(s, whole).map((u) => s.lanes.get(u.id) ?? 0),
                );
            if (!titles) {
                // a shut collection leaves no tint, unlike a period
                if (k || whole.period)
                    band(a, b, r, colour, on, lane, k, !!whole.period);
                // its line takes the pointer, under anything drawn later
                if (s.open.has(whole.id) && !whole.period) {
                    const y = ly + shift(lane) + (top + bottom) / 2;
                    hits.push({
                        t: { e: whole },
                        x0: a,
                        y0: y - 6,
                        x1: b,
                        y1: y + 6,
                        bare: true,
                    });
                }
                continue;
            }
            if (!k) continue;
            ctx.globalAlpha = fade * k;
            const title = whole.title.toUpperCase();
            const w = measure(title, headFont);
            const x = Math.min(
                Math.max(a + headGap, edge),
                b - w - headGap,
                width - edge - w,
            );
            if (x < a) continue;
            if (
                open.some(
                    (o) =>
                        o.whole.partOf === whole.id &&
                        o.k > 0 &&
                        o.a < x + w + headGap &&
                        o.b > x - headGap,
                )
            )
                continue;
            const y = ty(lane);
            ctx.fillStyle = alpha(ink.paper, 0.75);
            ctx.fillRect(x - 3, y - 7, w + 6, 14);
            const plain = hue(whole);
            ctx.fillStyle = on
                ? colour
                : plain
                  ? blend(plain, ink.soft, 0.35)
                  : ink.soft;
            ctx.fillText(title, x, y);
            if (s.open.has(whole.id))
                hits.push({
                    t: { e: whole },
                    x0: x - 3,
                    y0: y - 8,
                    x1: x + w + 3,
                    y1: y + 8,
                });
        }
        ctx.globalAlpha = fade;
    };

    /** draw a slot; true while its labels are still moving */
    const slot = (s: Slot, dt: number): boolean => {
        if (!s.events.length) return false;
        const y0 = middle() + s.at;
        /** an entry on a branch, drawn faint, whether on its own line or folded onto the main one */
        const faint = (m: Mark): boolean =>
            !!s.line || (!!m.e?.branch && !guests.has(m.e));
        // alone, a slot's notches cross the line, since its labels go both ways
        const [top, bottom] =
            sidesOf(s).length > 1 ? [-3, 3] : s.home < 0 ? [-5, 0] : [0, 5];
        const ly = Math.round(y0) + 0.5;

        // a notch for every event in sight, labelled or not; on a shut branch, only its most
        // important, and those only once it's drawn
        ctx.globalAlpha = s.line ? branchFade : 1;
        ctx.lineWidth = 1;
        const stop =
            s.shut && !s.few
                ? 0
                : seek(s.events, dotYear, scale.year(width + 2), true);
        const first = seek(s.events, dotYear, scale.year(-2), false);
        for (const c of tinted ? [undefined, ...ink.pair] : [undefined]) {
            ctx.strokeStyle = c ? blend(ink.rule, c, 0.6) : ink.rule;
            ctx.beginPath();
            for (let i = first; i < stop; i++) {
                const e = s.events[i]!;
                if ((s.shut && e.rank > 1) || hue(e) !== c) continue;
                const x = Math.round(scale.x(dotYear(e))) + 0.5;
                const on = s.line ? lineAt(s, x) : ly;
                ctx.moveTo(x, on + top);
                ctx.lineTo(x, on + bottom);
            }
            ctx.stroke();
        }
        // each collection's band grows as it opens and fades as it shuts
        let growing = false;
        for (const id of new Set([...s.open, ...s.grown.keys()])) {
            const to = s.open.has(id) ? 1 : 0;
            const was = s.grown.get(id) ?? 0;
            const now =
                to > was
                    ? Math.min(1, was + dt / growth)
                    : Math.max(0, was - dt / growth);
            if (!now && !to) s.grown.delete(id);
            else s.grown.set(id, now);
            if (now !== to) growing = true;
        }
        ctx.globalAlpha *= aside();
        brackets(s, y0, false);
        ctx.globalAlpha = 1;

        const year = (n: Shown): number => n.m.year;
        const from = seek(s.order, year, scale.year(-s.widest), false);
        const end = seek(s.order, year, scale.year(width + maxShift), true);
        const moving = ease(s, from, end, dt);

        // settled, unlit labels are drawn together; the rest one by one, on top
        const quiet: Item[] = [];
        const loud: Item[] = [];
        for (let i = from; i < end; i++) {
            const n = s.order[i]!;
            if (!n.a) continue;
            const x = scale.x(n.m.year);
            const y = y0 + n.dir * n.d;
            if (Math.min(y, y0) > height || Math.max(y, y0) < 0) continue;
            const it = {
                n,
                x,
                tx: x + n.s,
                y,
                w: wide(n.m),
            };
            const e = n.m.e;
            if (
                n.a < 0.99 ||
                floats(n.m) ||
                faint(n.m) ||
                (e &&
                    (e === focused ||
                        e === hovered ||
                        e === leaving ||
                        onThread(e)))
            )
                loud.push(it);
            else quiet.push(it);
        }

        // a batch to each timeline's colour, or just the one
        const batches = [...new Set(quiet.map((it) => hue(it.n.m.e)))].map(
            (c) => quiet.filter((it) => hue(it.n.m.e) === c),
        );
        const each = (
            which: (m: Mark) => boolean,
            paint: (them: Item[], like: Mark) => void,
        ): void => {
            for (const batch of batches) {
                const them = batch.filter((it) => which(it.n.m));
                if (them[0]) paint(them, them[0].n.m);
            }
        };
        ctx.globalAlpha = aside();
        ctx.lineWidth = 1;
        for (const strong of [false, true])
            for (const dashed of [false, true])
                each(
                    (m) => bold(m) === strong && disputed(m) === dashed,
                    (them, like) => {
                        ctx.strokeStyle = stemInk(like);
                        ctx.setLineDash(dashed ? [3, 3] : []);
                        ctx.beginPath();
                        for (const it of them) stemPath(it, y0);
                        ctx.stroke();
                    },
                );
        ctx.setLineDash([]);
        for (const strong of [false, true])
            each(
                (m) => !hollow(m) && bold(m) === strong,
                (them, like) => {
                    ctx.fillStyle = dotInk(like);
                    ctx.beginPath();
                    for (const it of them) dotPath(it.x, y0, it.n.m);
                    ctx.fill();
                },
            );
        each(hollow, (them, like) => {
            ctx.fillStyle = ink.paper;
            ctx.strokeStyle = hue(like.e) ?? ink.soft;
            ctx.beginPath();
            for (const it of them) dotPath(it.x, y0, it.n.m);
            ctx.fill();
            ctx.stroke();
        });

        ctx.textBaseline = 'middle';
        for (const it of quiet)
            if (it.n.m.held) {
                ring(it.x, y0, dotInk(it.n.m));
                write(it, false);
            }
        // a font to a rank, so each batch takes its rank's ink
        for (const font of new Set(quiet.map((it) => it.n.m.font)))
            each(
                (m) => m.font === font && !m.held,
                (them, like) => {
                    ctx.font = font;
                    ctx.fillStyle = inkOf(like);
                    for (const it of them)
                        ctx.fillText(it.n.m.title, it.tx + textGap, it.y);
                },
            );
        ctx.globalAlpha = 1;
        for (const it of quiet) hitOf(it);

        const weight = (it: Item): number =>
            it.n.m.e === focused ? 2 : it.n.m.e === hovered ? 1 : 0;
        loud.sort((a, b) => weight(a) - weight(b));
        for (const it of loud)
            drawOne(it, y0, faint(it.n.m), s.line ? lineAt(s, it.x) : y0);
        return moving || growing;
    };

    const draw = (v: View): void => {
        view = v;
        scale = even(view, width);
        const now = performance.now();
        const dt = easing ? Math.min(now - last, 64) : 16;
        last = now;
        hits = [];
        cards = [];
        // the rest fades back as a thread is followed, an arc opened, or under a lens with arcs,
        // all but the lit arcs' ends; and the thread draws itself out
        const away = stops.size || ends.size || arcs.length ? 1 : 0;
        spared = new Set(
            arcs
                .filter(shining)
                .flatMap((a) => [a.from.id, ...(a.to ? [a.to.id] : [])]),
        );
        const pace = ink.slow ? dt / ink.slow : 1;
        hush =
            away > hush
                ? Math.min(away, hush + pace)
                : Math.max(away, hush - pace);
        drawn = Math.min(1, drawn + pace / 3);
        if (!hush) thread = [];
        let drawing = false;
        for (const a of arcs)
            if (shining(a)) {
                const k = Math.min(1, (out.get(a.id) ?? 0) + pace / 2);
                out.set(a.id, k);
                if (k < 1) drawing = true;
            } else out.delete(a.id);

        if (width) {
            const level = Math.floor(Math.log2(scale.perYear) * 4);
            let waiting = false;
            host(level);
            for (const s of everything()) {
                if (!s.events.length || level === s.level) continue;
                // squeezed labels would overlap, so they move at once; spreading ones wait,
                // unless a collection opens
                if (
                    due ||
                    Number.isNaN(s.level) ||
                    level < s.level ||
                    shutAt(s, level) !== s.shut ||
                    fewAt(s, level) !== s.few ||
                    beyondKey(s, level) !== s.beyond ||
                    !same(openAt(s, level), s.open)
                )
                    relayout(s, level);
                else waiting = true;
            }
            due = false;
            if (waiting) {
                clearTimeout(timer);
                timer = window.setTimeout(() => {
                    due = true;
                    draw(view);
                }, rest);
            }
        }
        clampOffset();

        // everything is drawn on clear glass, the milestones slipped beneath. It
        // stays clear, so the page's title shows through from behind
        ctx.clearRect(0, 0, width, height);
        line();
        if (hovered && hovered !== focused) range(hovered, false);
        if (focused) range(focused, true);
        easing = everything()
            .map((s) => slot(s, dt))
            .some(Boolean);
        if (!slots.above.events.length && !slots.below.events.length) {
            ctx.font = `400 13px ${sans}`;
            ctx.fillStyle = ink.soft;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('No timeline chosen', width / 2, middle() - 28);
            ctx.textAlign = 'left';
        }
        years();
        for (const s of everything())
            if (s.events.length) {
                ctx.globalAlpha = (s.line ? branchFade : 1) * aside();
                brackets(s, middle() + s.at, true);
                ctx.globalAlpha = 1;
            }
        branchTitles();
        tied();
        for (const c of cards) card(c);
        if (thread.length && canvas.width && canvas.height)
            // only its own stops' labels hide it
            beneath(stitches, threadHidden, (t) => 'e' in t && onThread(t.e));
        // the branches' lines pass under the labels, the milestones under them
        if (lines.above.length || lines.below.length)
            beneath(branchLines, branchHidden);
        // the promises kept pass under the labels, over the milestones
        // the lit over the rest, and only labels still at full strength cover them
        tagHits = [];
        // the arcs pass under the labels at full strength, and over the faded
        const lively = (t: Target): boolean =>
            !hush || !('e' in t) || t.e === focused || onThread(t.e);
        const faded = (t: Target): boolean => !lively(t);
        if (arcs.length && canvas.width && canvas.height) {
            if (raise()) easing = true;
            // one layer, the lit over the rest; the lit names fade every line beneath them
            beneath(
                (c) => {
                    tagHits = [];
                    bows(c, false);
                    bows(c, true);
                },
                arcHidden,
                lively,
                faded,
            );
        }
        if (drawing) easing = true;
        if (under()) easing = true;
        if (hush !== away || (thread.length && drawn < 1)) easing = true;

        if ((easing || busy()) && !frame)
            frame = requestAnimationFrame(() => {
                frame = 0;
                draw(view);
            });
    };

    resize();
    new ResizeObserver(() => {
        resize();
        draw(view);
    }).observe(canvas);
    window.addEventListener(turned, () => {
        ink = readInk();
        draw(view);
    });

    return {
        draw,
        // in the page's pixels, not the drawing's
        scale: () => ({
            x: (year) => scale.x(year) * shrink,
            year: (x) => scale.year(x / shrink),
            perYear: scale.perYear * shrink,
        }),
        fill: (side, events, list = []) => {
            given[side] = { events, lines: list };
            share(side);
            // the other slot spreads or draws back
            for (const s of everything()) s.level = NaN;
            if (
                focused &&
                !events.includes(focused) &&
                !slots[side === 'above' ? 'below' : 'above'].events.includes(
                    focused,
                )
            )
                focused = undefined;
            draw(view);
        },
        lift: (dy) => {
            offset += dy / shrink;
            draw(view);
        },
        begin: (at) => {
            start = at;
            draw(view);
        },
        reach: (e) => {
            for (const s of everything()) {
                if (s.parts.has(e.id)) return reach(e, within(s, e.id));
            }
            return undefined;
        },
        opened: (e) => everything().some((s) => s.open.has(e.id)),
        hit: (px, py) => {
            const [x, y] = [px / shrink, py / shrink];
            // the last drawn is on top
            for (let i = hits.length - 1; i >= 0; i--) {
                const h = hits[i]!;
                if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1)
                    return h.t;
            }
            // arcs lie under everything else, and milestones under them
            const a = arcAt(x, y);
            if (a) return { arc: a };
            return flagAt(x, y)?.t;
        },
        focus: (e) => {
            if (e !== focused) {
                const now = performance.now();
                // each card carries on from where it was: the old one folds from however open it
                // got, and one picked again while folding reopens from there
                const was = opening(focused)[0];
                const back = e && e === leaving ? opening(e)[0] : 0;
                leaving = focused;
                leftFrom = was;
                left = now;
                opened = now - unease(back) * ink.slow;
            }
            focused = e;
            // a picked event without a label gets one
            for (const s of everything())
                if (
                    e &&
                    !Number.isNaN(s.level) &&
                    s.events.includes(e) &&
                    ![-1, 1].some((d) => s.shown.get(`${d} ${e.id}`)?.to.a)
                )
                    relayout(s, s.level);
            draw(view);
        },
        flag: (list) => {
            flags = list;
            draw(view);
        },
        mark: (m) => {
            const key = m && (m.e?.id ?? ' yet');
            if (key === marked) return;
            marked = key;
            draw(view);
        },
        arcs: (list) => {
            arcs = list;
            out.clear();
            tagHits = [];
            draw(view);
        },
        // drawn with the fill that follows
        tint: (of) => {
            tinted = of;
        },
        hold: (ids) => {
            held = ids;
        },
        unfade: (ids) => {
            unfaded = new Set(ids);
            draw(view);
        },
        markArc: (a) => {
            if (a?.id === arcMarked) return;
            arcMarked = a?.id;
            ends = new Set(a ? [a.from.id, ...(a.to ? [a.to.id] : [])] : []);
            // its ends get labels, whatever else goes without
            for (const s of everything())
                if (!Number.isNaN(s.level)) relayout(s, s.level);
            draw(view);
        },
        follow: (list, from) => {
            const same =
                list.length === stops.size &&
                list.every((e) => stops.has(e.id));
            if (list.length) thread = list;
            if (same) return draw(view);
            stops = new Set(list.map((e) => e.id));
            const start = from ?? list[0];
            if (start) {
                drawn = 0;
                origin = dotYear(start);
            }
            // its stops get labels, whatever else goes without
            for (const s of everything())
                if (!Number.isNaN(s.level)) relayout(s, s.level);
            draw(view);
        },
        eras: (list) => {
            eras = list;
            pointed = undefined;
            // their names take room below the line, so the labels make way
            for (const s of everything())
                if (!Number.isNaN(s.level)) relayout(s, s.level);
            draw(view);
        },
        point: (x, y) => {
            const on =
                x === undefined || y === undefined
                    ? undefined
                    : flagAt(x / shrink, y / shrink)?.key;
            const over =
                x === undefined || y === undefined
                    ? undefined
                    : arcAt(x / shrink, y / shrink)?.id;
            if (on !== lit || over !== arcOn) {
                lit = on;
                arcOn = over;
                draw(view);
            }
            const at = x === undefined ? undefined : scale.year(x / shrink);
            const side = y !== undefined && y / shrink < middle() ? -1 : 1;
            const r =
                at === undefined
                    ? undefined
                    : eras.find(
                          (r) =>
                              (r.side ?? side) === side &&
                              r.from <= at &&
                              at < r.until,
                      );
            if (r === pointed) return;
            pointed = r;
            draw(view);
        },
        hover: (e) => {
            if (e === hovered) return;
            hovered = e;
            draw(view);
        },
        beside: (e, way) => {
            const own = slotOf(e);
            if (!own) return undefined;
            const year = dotYear(e);
            // the lines on its side that run at its year, from the top of the screen down
            const run = [slots[sideOf(own)], ...lines[sideOf(own)]]
                .filter(
                    (s) =>
                        !s.line ||
                        (s.line.from <= year &&
                            year <= (s.line.until ?? Infinity)),
                )
                .sort((p, q) => p.at - q.at);
            const next = run[run.indexOf(own) + (way === 'up' ? -1 : 1)];
            if (
                !next ||
                next.shut ||
                (next.line && !seen(next.line, scale.perYear))
            )
                return undefined;
            const showing = next.events.filter(
                (x) =>
                    x.back === undefined &&
                    !next.open.has(x.id) &&
                    !next.hidden.has(x.id) &&
                    wholes(next, x).every((w) => next.open.has(w.id)),
            );
            return showing.reduce<Event | undefined>(
                (best, x) =>
                    !best ||
                    Math.abs(dotYear(x) - year) < Math.abs(dotYear(best) - year)
                        ? x
                        : best,
                undefined,
            );
        },
    };
};
