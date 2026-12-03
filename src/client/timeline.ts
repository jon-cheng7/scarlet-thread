// The timeline on one canvas: a single line across the middle, with two slots of events
// sprouting from it on curved stems, one above and one below. Labels ease to new places as the zoom changes

import type { Event } from '../shared/data.ts';
import { even, type Scale } from './scale.ts';
import { ticks, yearLabel } from './ticks.ts';
import type { View } from './view.ts';

/** serif for the picked event's title, sans for everything else */
const serif = '"Newsreader Variable", Georgia, serif';
const sans = '"Inter Variable", system-ui, sans-serif';
const dateFont = `400 12px ${sans}`;
const pickedFont = `500 17px ${serif}`;
/** how far the first row of labels stands off the line */
const stemBase = 36;
/** the height of the curve where a stem swings sideways */
const swing = 22;
const rowGap = 24;
const maxRows = 40;
/** how far a label may stray sideways from its year, in pixels */
const maxShift = 80;
/** what a pixel of straying costs, against a pixel further out */
const shiftCost = 0.5;
const margin = 48;
/** the years along the bottom */
const ruler = 28;
/** room kept left of a stem, from the stem to its text, and after the text */
const before = 6;
const textGap = 10;
const after = 14;

type Ink = {
    paper: string;
    ink: string;
    soft: string;
    rule: string;
    scarlet: string;
};

const readInk = (): Ink => {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string): string => css.getPropertyValue(name).trim();
    return {
        paper: v('--st-paper'),
        ink: v('--st-ink'),
        soft: v('--st-ink-soft'),
        rule: v('--st-rule'),
        scarlet: v('--st-scarlet'),
    };
};

/** a hex colour with some see-through */
const alpha = (hex: string, a: number): string => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** when an event happened, as a line of text: 'c. 516 BC', '167 BC – 160 BC', 'AD 66 – 73, maybe 74' */
export const dateText = (e: Event): string => {
    const w = e.when;
    let text = (w.rough ? 'c. ' : '') + yearLabel(w.at);
    if (w.until !== undefined) text += ` – ${yearLabel(w.until)}`;
    if (w.earliest !== undefined || w.latest !== undefined)
        text += `; between ${yearLabel(w.earliest ?? w.at)} and ${yearLabel(w.latest ?? w.until ?? w.at)}`;
    return text;
};

/** where an event's dot sits: the middle of its year, or the start of something that lasted */
const dotYear = (e: Event): number =>
    e.when.until !== undefined ? e.when.at : e.when.at + 0.5;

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

/** a label's row and how far it strays sideways from its year */
type Spot = { row: number; shift: number };

export type Side = 'above' | 'below';

export type Timeline = {
    draw: (view: View) => void;
    /** the scale for the last view drawn, for turning a pointer into a year */
    scale: () => Scale;
    /** fill a slot, or empty it */
    fill: (side: Side, events: Event[]) => void;
    /** move everything up or down, in pixels */
    lift: (dy: number) => void;
    /** the event under a point on the canvas */
    hit: (x: number, y: number) => Event | undefined;
    focus: (e: Event | undefined) => void;
    hover: (e: Event | undefined) => void;
};

/** where a label is drawn now: distance out, sideways stray and fade, easing towards `to` */
type Shown = {
    d: number;
    s: number;
    a: number;
    to: { d: number; s: number; a: number };
};
type Slot = { events: Event[]; level: number; shown: Map<Event, Shown> };
type Hit = { e: Event; x0: number; y0: number; x1: number; y1: number };

const emptySlot = (events: Event[] = []): Slot => ({
    events,
    level: NaN,
    shown: new Map(),
});

export const timeline = (canvas: HTMLCanvasElement): Timeline => {
    const ctx = canvas.getContext('2d')!;
    let ink = readInk();
    let view: View = { from: 0, until: 1 };
    let scale = even(view, 1);
    let width = 0;
    let height = 0;
    let offset = 0;
    let focused: Event | undefined;
    let hovered: Event | undefined;
    let hits: Hit[] = [];
    let frame = 0;
    let last = 0;
    let easing = false;

    const slots: Record<Side, Slot> = {
        above: emptySlot(),
        below: emptySlot(),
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

    const eventFont = (e: Event): string =>
        `${e.rank === 1 ? 600 : 400} 13px ${sans}`;

    /** each label's spot: the row nearest the line, straying as little as it can, clear of
     * every other label and of the stems rising past. Most important first */
    const place = (events: Event[], perYear: number): Map<Event, Spot> => {
        const order = [...events].sort(
            (a, b) => a.rank - b.rank || dotYear(a) - dotYear(b),
        );
        const rows: Taken[] = [];
        const spots = new Map<Event, Spot>();
        for (const e of order) {
            const x = dotYear(e) * perYear;
            const right = textGap + measure(e.title, eventFont(e)) + after;
            let best: { row: number; at: number; cost: number } | undefined;
            for (
                let r = 0;
                r < maxRows && (!best || r * rowGap < best.cost);
                r++
            ) {
                // straight up, or butted against a label or stem nearby
                const tries = [x];
                for (let i = 0; i <= r; i++) {
                    const row = rows[i];
                    if (!row) continue;
                    for (
                        let j = firstAfter(row, x - maxShift - before);
                        j < row.length && row[j]![0] < x + maxShift + right;
                        j++
                    ) {
                        const [a, b] = row[j]!;
                        if (i === r) tries.push(b + before, a - right);
                        else tries.push(b + 3, a - 3);
                    }
                }
                const near = tries
                    .filter((t) => Math.abs(t - x) <= maxShift)
                    .sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
                const at = near.find((t) => {
                    if (!clear(rows[r], t - before, t + right)) return false;
                    for (let i = 0; i < r; i++)
                        if (!clear(rows[i], t - 2, t + 2)) return false;
                    return true;
                });
                if (at === undefined) continue;
                const cost = r * rowGap + Math.abs(at - x) * shiftCost;
                if (!best || cost < best.cost) best = { row: r, at, cost };
            }
            if (!best) continue;
            const take = (i: number, a: number, b: number): void => {
                const row = (rows[i] ??= []);
                row.splice(firstAfter(row, a), 0, [a, b]);
            };
            take(best.row, best.at - before, best.at + right);
            // the stem's path through the rows it rises past
            for (let i = 0; i < best.row; i++)
                take(i, best.at - 2, best.at + 2);
            spots.set(e, { row: best.row, shift: best.at - x });
        }
        return spots;
    };

    /** lay a slot out afresh when the zoom crosses a step. Between steps the years only
     * spread, so labels laid out at the step's start stay clear of each other */
    const relayout = (s: Slot): void => {
        if (!s.events.length || !width) return;
        const level = Math.floor(Math.log2(scale.perYear) * 4);
        if (level === s.level) return;
        s.level = level;
        const spots = place(s.events, 2 ** (level / 4));
        for (const [e, n] of s.shown) if (!spots.has(e)) n.to.a = 0;
        for (const [e, p] of spots) {
            const to = { d: stemBase + p.row * rowGap, s: p.shift, a: 1 };
            const n = s.shown.get(e);
            if (n) n.to = to;
            else s.shown.set(e, { d: to.d, s: to.s, a: 0, to });
        }
    };

    /** move every label a step towards its spot; true while any still moves */
    const ease = (dt: number): boolean => {
        const k = 1 - Math.exp(-dt / 140);
        let moving = false;
        for (const s of Object.values(slots))
            for (const [e, n] of s.shown) {
                if (
                    Math.abs(n.to.d - n.d) < 0.3 &&
                    Math.abs(n.to.s - n.s) < 0.3 &&
                    Math.abs(n.to.a - n.a) < 0.02
                ) {
                    n.d = n.to.d;
                    n.s = n.to.s;
                    n.a = n.to.a;
                    if (!n.a) s.shown.delete(e);
                    continue;
                }
                n.d += (n.to.d - n.d) * k;
                n.s += (n.to.s - n.s) * k;
                n.a += (n.to.a - n.a) * k;
                moving = true;
            }
        return moving;
    };

    const middle = (): number => (height - ruler) / 2 + offset;

    /** how far a slot reaches from the line, for keeping it in reach when lifting */
    const reach = (s: Slot): number => {
        let d = 0;
        for (const n of s.shown.values()) if (n.to.a) d = Math.max(d, n.to.d);
        return d ? d + rowGap : 0;
    };

    const clampOffset = (): void => {
        const half = (height - ruler) / 2;
        const up = Math.max(0, reach(slots.above) + margin - half);
        const down = Math.max(0, reach(slots.below) + margin - half);
        offset = Math.min(Math.max(offset, -down), up);
    };

    const resize = (): void => {
        const dpr = window.devicePixelRatio || 1;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const line = (): void => {
        const y = Math.round(middle()) + 0.5;
        ctx.strokeStyle = ink.soft;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        ctx.lineWidth = 1;
        for (const t of ticks(view, width, 110)) {
            if (!t.major) continue;
            const x = Math.round(scale.x(t.year)) + 0.5;
            if (x < 0 || x > width) continue;
            ctx.beginPath();
            ctx.moveTo(x, y - 4);
            ctx.lineTo(x, y + 4);
            ctx.stroke();
        }
    };

    /** the years, along the bottom */
    const years = (): void => {
        ctx.fillStyle = ink.paper;
        ctx.fillRect(0, height - ruler, width, ruler);
        ctx.font = `450 11px ${sans}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        for (const t of ticks(view, width, 110)) {
            const x = scale.x(t.year);
            if (x < -60 || x > width + 60) continue;
            ctx.fillStyle = t.major ? ink.ink : ink.soft;
            ctx.fillText(t.label, x, height - ruler / 2);
        }
        ctx.textAlign = 'left';
    };

    /** a picked event's span and uncertainty, laid over the line */
    const range = (e: Event, strong: boolean): void => {
        const w = e.when;
        const y = Math.round(middle()) + 0.5;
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
        if (w.earliest !== undefined || w.latest !== undefined)
            bar(
                scale.x(w.earliest ?? w.at),
                scale.x((w.latest ?? w.until ?? w.at) + 1),
                alpha(colour, 0.3),
            );
        if (w.until !== undefined) bar(scale.x(w.at), scale.x(w.until), colour);
    };

    const slot = (side: Side): void => {
        const s = slots[side];
        if (!s.shown.size) return;
        const dir = side === 'above' ? -1 : 1;
        const y0 = middle();
        const shift = view.from * scale.perYear;

        // quiet ones first, so a picked or hovered event draws over the rest
        const weight = (e: Event): number =>
            e === focused ? 2 : e === hovered ? 1 : 0;
        const order = [...s.shown].sort(([a], [b]) => weight(a) - weight(b));

        for (const [e, n] of order) {
            const x = dotYear(e) * scale.perYear - shift;
            const tx = x + n.s;
            const font = eventFont(e);
            const labelWidth = measure(e.title, font);
            if (
                Math.max(x, tx + textGap + labelWidth) < -10 ||
                Math.min(x, tx) > width + 10
            )
                continue;
            const y = y0 + dir * n.d;
            if (Math.min(y, y0) > height || Math.max(y, y0) < 0) continue;
            const strong = e === focused;
            const lit = strong || e === hovered;
            ctx.globalAlpha = n.a;

            // up from the line, swinging across to the label's column, then a hook into the text
            ctx.strokeStyle = strong
                ? ink.scarlet
                : lit
                  ? ink.ink
                  : e.rank === 1
                    ? ink.soft
                    : ink.rule;
            ctx.lineWidth = strong ? 1.5 : 1;
            const mid = y0 + (dir * swing) / 2;
            ctx.beginPath();
            ctx.moveTo(x, y0);
            ctx.bezierCurveTo(x, mid, tx, mid, tx, y0 + dir * swing);
            ctx.lineTo(tx, y - dir * 6);
            ctx.quadraticCurveTo(tx, y, tx + 6, y);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(x, y0, 3, 0, Math.PI * 2);
            ctx.fillStyle = strong
                ? ink.scarlet
                : lit || e.rank === 1
                  ? ink.ink
                  : ink.soft;
            if (e.when.rough) {
                ctx.strokeStyle = ctx.fillStyle;
                ctx.fillStyle = ink.paper;
                ctx.fill();
                ctx.stroke();
            } else ctx.fill();

            ctx.textBaseline = 'middle';
            if (strong) {
                // a backing so the title and dates read over their neighbours
                ctx.fillStyle = ink.paper;
                ctx.fillRect(
                    tx + textGap - 4,
                    y - 12,
                    Math.max(
                        measure(e.title, pickedFont),
                        measure(dateText(e), dateFont),
                    ) + 8,
                    40,
                );
            }
            ctx.font = strong ? pickedFont : font;
            ctx.fillStyle = strong ? ink.scarlet : ink.ink;
            ctx.fillText(e.title, tx + textGap, y);
            if (strong) {
                ctx.font = dateFont;
                ctx.fillStyle = ink.soft;
                ctx.fillText(dateText(e), tx + textGap, y + 18);
            }
            ctx.globalAlpha = 1;
            if (n.a > 0.5)
                hits.push({
                    e,
                    x0: tx - 4,
                    y0: y - 11,
                    x1: tx + textGap + labelWidth + 4,
                    y1: y + 11,
                });
        }
    };

    const draw = (v: View): void => {
        view = v;
        scale = even(view, width);
        const now = performance.now();
        const dt = easing ? Math.min(now - last, 64) : 16;
        last = now;
        hits = [];
        relayout(slots.above);
        relayout(slots.below);
        easing = ease(dt);
        clampOffset();

        ctx.fillStyle = ink.paper;
        ctx.fillRect(0, 0, width, height);
        line();
        if (hovered && hovered !== focused) range(hovered, false);
        if (focused) range(focused, true);
        slot('above');
        slot('below');
        years();

        if (easing && !frame)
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
    matchMedia('(prefers-color-scheme: dark)').addEventListener(
        'change',
        () => {
            ink = readInk();
            draw(view);
        },
    );

    return {
        draw,
        scale: () => scale,
        fill: (side, events) => {
            slots[side] = emptySlot(events);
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
            offset += dy;
            draw(view);
        },
        hit: (x, y) => {
            // the last drawn is on top
            for (let i = hits.length - 1; i >= 0; i--) {
                const h = hits[i]!;
                if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1)
                    return h.e;
            }
            return undefined;
        },
        focus: (e) => {
            focused = e;
            draw(view);
        },
        hover: (e) => {
            if (e === hovered) return;
            hovered = e;
            draw(view);
        },
    };
};
