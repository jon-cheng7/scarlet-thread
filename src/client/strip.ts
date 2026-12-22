// The strip along the top: the whole timeline in small, with a window over the part on screen.
// Drag the window to scrub, its edges to zoom, or press anywhere to jump there. It shows only
// once there's something off screen, with a button at its end to see it all again. Two timelines
// take a row each, as they share the line below

import type { Dated } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { turned } from './mode.ts';
import { spot } from './story.ts';
import { today, unplace, yearLabel } from './ticks.ts';
import type { Mover, View } from './view.ts';

type Span = { title: string; start: number; end: number };
/** a timeline on the strip */
export type Row = {
    events: Dated[];
    eras: Span[];
    /** its colour, a style token's name, when it's merged with another */
    hue?: string;
};
/** what there is to see, all in places on the axis */
export type Whole = {
    world: View;
    /** the one timeline, or the upper and the lower */
    rows: Row[];
};

export type Strip = {
    node: HTMLElement;
    fill: (whole: Whole) => void;
    /** where the milestones stand */
    mark: (at: number[]) => void;
    /** move the window to the part on screen */
    look: (v: View) => void;
};

/** the strip's height, as style.css has it */
const tall = 52;
/** the eras' names, and the room either side of one */
const font = '500 11px "Inter Variable", system-ui, sans-serif';
const pad = 6;
/** the most of the strip the names take, so the stretches with none keep some */
const named = 0.94;
/** the least of the window to draw, so there's always something to grab */
const least = 12;
/** how close to the window's edge takes hold of it, outside and in */
const reach = 8;
const inner = 5;
/** how far a press may stray and still be a click */
const slop = 4;
/** the window this near the whole, and there's nothing to show */
const nearly = 0.9;

/** a year in round numbers, as that's all a strip this small can tell */
const roughly = (at: number): string => {
    const year = Math.round(unplace(at));
    if (year > today) return 'Still to come';
    const near = (n: number): number => Math.max(Math.round(n / 10) * 10, 1);
    return yearLabel(year > 0 ? near(year) : 1 - near(1 - year));
};

/** as much of a name as there's room for */
const cut = (
    c: CanvasRenderingContext2D,
    name: string,
    room: number,
): string => {
    if (c.measureText(name).width <= room) return name;
    for (let n = name.length - 1; n > 1; n--) {
        const short = `${name.slice(0, n).trimEnd()}…`;
        if (c.measureText(short).width <= room) return short;
    }
    return '';
};

type Part = 'from' | 'until' | 'body' | 'off';

export const strip = (move: Mover): Strip => {
    const canvas = el('canvas', 'st-strip-all');
    const frame = el('div', 'st-strip-window');
    const tip = el('div', 'st-strip-tip');
    const track = el(
        'div',
        'st-strip-track',
        el('div', 'st-strip-clip', frame, canvas),
        tip,
    );
    // all it does, the keys do too
    track.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    // a span opening out to both ends
    const all = button('', () => move.fit(), 'st-strip-out');
    all.innerHTML =
        '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1.5 3v10M18.5 3v10M5 8h10M7.5 5.5L5 8l2.5 2.5M12.5 5.5L15 8l-2.5 2.5"/></svg>';
    all.append('All');
    all.title = 'See the whole timeline';
    all.setAttribute('aria-label', 'See the whole timeline');
    const node = el('div', 'st-strip', track, all);

    let whole: Whole = {
        world: { from: 0, until: 1 },
        rows: [],
    };
    let marks: number[] = [];
    let width = 0;

    /** where the eras' edges fall on the strip, its two ends among them, left to right */
    let stops: { at: number; x: number }[] = [];

    /** a row's own share of the strip: room for each era's name, and the rest by how long they
     * last, evened out, or the longest would squeeze the others to nothing */
    const shares = (
        c: CanvasRenderingContext2D,
        { eras }: Row,
    ): { from: number; until: number; w: number }[] => {
        const { world } = whole;
        const parts: { from: number; until: number; name: number }[] = [];
        let at = world.from;
        const add = (until: number, name: number): void => {
            if (until <= at) return;
            parts.push({ from: at, until, name });
            at = until;
        };
        for (const r of eras) {
            add(Math.min(r.start, world.until), 0);
            add(
                Math.min(r.end, world.until),
                c.measureText(r.title).width + 2 * pad,
            );
        }
        add(world.until, 0);
        const names = parts.reduce((n, q) => n + q.name, 0);
        const fit = Math.min(1, (width * named) / (names || 1));
        const weigh = (q: View): number => Math.sqrt(q.until - q.from);
        const weight = parts.reduce((n, q) => n + weigh(q), 0);
        return parts.map((q) => ({
            from: q.from,
            until: q.until,
            w:
                q.name * fit +
                ((width - names * fit) * weigh(q)) / (weight || 1),
        }));
    };

    /** share the strip out: where two rows want different room for the same years, the most
     * either wants, so both rows' names fit as well as they can and the years stay in line */
    const lay = (): void => {
        const { world, rows } = whole;
        const c = canvas.getContext('2d')!;
        c.font = font;
        // one with no eras has no names to make room for
        const wanting = rows.filter((r) => r.eras.length);
        const lists = (
            wanting.length ? wanting : [{ events: [], eras: [] }]
        ).map((r) => shares(c, r));
        const cuts = [
            ...new Set([world.from, ...lists.flat().map((q) => q.until)]),
        ].sort((a, b) => a - b);
        const parts = cuts.slice(1).map((until, i) => {
            const from = cuts[i]!;
            return {
                until,
                w: Math.max(
                    ...lists.map((list) => {
                        const q = list.find(
                            (x) => x.from <= from && until <= x.until,
                        );
                        return q
                            ? (q.w * (until - from)) / (q.until - q.from)
                            : 0;
                    }),
                ),
            };
        });
        const total = parts.reduce((n, q) => n + q.w, 0);
        let x = 0;
        stops = [{ at: world.from, x }];
        for (const q of parts) {
            x += (q.w * width) / (total || 1);
            stops.push({ at: q.until, x });
        }
    };

    /** from one of a stop's two measures to the other; past the ends it runs on as it was */
    const across = (n: number, one: 'at' | 'x', other: 'at' | 'x'): number => {
        const past = stops.findIndex((q) => q[one] >= n);
        const i = Math.max(1, past < 0 ? stops.length - 1 : past);
        const a = stops[i - 1];
        const b = stops[i];
        if (!a || !b) return 0;
        return (
            a[other] +
            ((n - a[one]) * (b[other] - a[other])) / (b[one] - a[one])
        );
    };
    const xOf = (at: number): number => across(at, 'at', 'x');
    const atOf = (x: number): number => across(x, 'x', 'at');

    /** the window's edges in pixels, never so near that it can't be seen */
    const edges = (v: View): [number, number] => {
        const a = xOf(v.from);
        const b = xOf(v.until);
        const more = Math.max(least - (b - a), 0) / 2;
        return [a - more, b + more];
    };

    const look = (v: View): void => {
        if (!width) return;
        const { from, until } = whole.world;
        node.classList.toggle(
            'st-shown',
            whole.rows.some((r) => r.events.length) &&
                v.until - v.from < (until - from) * nearly,
        );
        const [a, b] = edges(v);
        frame.style.width = `${b - a}px`;
        frame.style.transform = `translateX(${a}px)`;
    };

    const paint = (): void => {
        if (!width) return;
        const dpr = devicePixelRatio || 1;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(tall * dpr);
        const c = canvas.getContext('2d')!;
        c.scale(dpr, dpr);
        const css = getComputedStyle(document.documentElement);
        const v = (name: string): string => css.getPropertyValue(name).trim();

        c.font = font;
        c.textBaseline = 'middle';
        const { rows } = whole;
        const two = rows.length > 1;
        const mid = tall / 2;
        for (const [n, row] of rows.entries()) {
            const top = n * mid;
            const deep = two ? mid : tall;
            for (const [i, r] of row.eras.entries()) {
                const a = xOf(r.start);
                const b = xOf(r.end);
                c.fillStyle = v(row.hue ?? '--st-ink');
                c.globalAlpha = row.hue ? 0.12 : 0.06;
                if (i % 2 === 0) c.fillRect(a, top, b - a, deep);
                c.globalAlpha = 1;
                c.fillStyle = v(row.hue ?? '--st-ink-soft');
                c.fillText(
                    cut(c, r.title, b - a - pad - 2),
                    a + pad,
                    !two ? 14 : n ? tall - 10 : 10,
                );
            }
        }

        // see-through, so the busy stretches come out darker. Two timelines' stand on a line
        // between them, each on its own side, or both across it when they're merged
        if (two) {
            c.fillStyle = v('--st-rule');
            c.globalAlpha = 0.5;
            c.fillRect(0, mid - 0.5, width, 1);
        }
        for (const [n, row] of rows.entries()) {
            c.fillStyle = v(row.hue ?? '--st-ink');
            c.globalAlpha = row.hue ? 0.6 : 0.4;
            for (const e of row.events) {
                const key = e.rank === 0;
                const long = !two
                    ? key
                        ? 18
                        : 11
                    : row.hue
                      ? key
                          ? 16
                          : 10
                      : key
                        ? 9
                        : 6;
                const y = !two
                    ? tall - 2 - long
                    : row.hue
                      ? mid - long / 2
                      : n
                        ? mid
                        : mid - long;
                c.fillRect(Math.round(xOf(spot(e))), y, 1, long);
            }
        }

        c.fillStyle = v('--st-scarlet');
        c.globalAlpha = 0.8;
        const high = two ? 17 : 26;
        const low = two ? 35 : tall - 2;
        for (const at of marks) {
            const x = Math.round(xOf(at));
            c.fillRect(x, high, 1, low - high);
            c.beginPath();
            c.moveTo(x, high);
            c.lineTo(x + 6, high + 3);
            c.lineTo(x, high + 6);
            c.fill();
        }
    };

    new ResizeObserver(() => {
        width = track.clientWidth;
        lay();
        paint();
        look(move.now());
    }).observe(track);
    window.addEventListener(turned, paint);

    /** where on the strip the pointer is */
    const local = (e: MouseEvent): number =>
        e.clientX - track.getBoundingClientRect().left;

    /** the part of the window at a point; a finger's too broad for the edges */
    const partAt = (x: number, finger: boolean): Part => {
        const [a, b] = edges(move.now());
        // a narrow window is all middle, its edges taken from outside
        const into = Math.min(inner, (b - a) / 4);
        if (!finger && x > a - reach && x < a + into) return 'from';
        if (!finger && x > b - into && x < b + reach) return 'until';
        return x >= a && x <= b ? 'body' : 'off';
    };

    const tell = (x: number): void => {
        const at = atOf(x);
        // both timelines' eras there, the upper's first
        const on = whole.rows.flatMap((row) =>
            row.eras.filter((r) => r.start <= at && at < r.end),
        );
        tip.textContent = [...on.map((r) => r.title), roughly(at)]
            .filter(Boolean)
            .join(' · ');
        tip.hidden = false;
        const half = tip.offsetWidth / 2 + 8;
        tip.style.left = `${Math.max(half, Math.min(width - half, x))}px`;
    };

    /** what's held: the part, where it was pressed, and the view when it was */
    let held: { part: Part; x: number; view: View; moved: boolean } | undefined;

    track.addEventListener('pointerdown', (e) => {
        if (e.button || held) return;
        e.preventDefault();
        track.setPointerCapture(e.pointerId);
        const x = local(e);
        const part = partAt(x, e.pointerType === 'touch');
        let view = move.now();
        if (part === 'off') {
            // it goes there, and can be dragged on from there
            const half = (view.until - view.from) / 2;
            view = { from: atOf(x) - half, until: atOf(x) + half };
            move.go(view);
        }
        held = { part, x, view, moved: false };
    });

    track.addEventListener('pointermove', (e) => {
        const x = local(e);
        tell(x);
        if (!held) {
            const part = partAt(x, e.pointerType === 'touch');
            track.style.cursor =
                part === 'off'
                    ? 'pointer'
                    : part === 'body'
                      ? 'grab'
                      : 'ew-resize';
            return;
        }
        if (Math.abs(x - held.x) > slop) held.moved = true;
        if (!held.moved) return;
        const { part, view } = held;
        if (part === 'body' || part === 'off') track.style.cursor = 'grabbing';
        /** a place in the view when it was pressed, moved as far along the strip as the hand */
        const along = (at: number): number => atOf(xOf(at) + x - held!.x);
        // an edge stops a little short of the other
        const room = 4;
        if (part === 'from')
            move.go(
                {
                    from: Math.min(along(view.from), view.until - room),
                    until: view.until,
                },
                'follow',
            );
        else if (part === 'until')
            move.go(
                {
                    from: view.from,
                    until: Math.max(along(view.until), view.from + room),
                },
                'follow',
            );
        else {
            const half = (view.until - view.from) / 2;
            const centre = along((view.from + view.until) / 2);
            move.go({ from: centre - half, until: centre + half }, 'follow');
        }
    });

    const drop = (): void => {
        held = undefined;
        track.style.cursor = '';
    };
    track.addEventListener('pointerup', drop);
    track.addEventListener('pointercancel', drop);
    track.addEventListener('pointerleave', () => {
        tip.hidden = true;
    });
    track.addEventListener('dblclick', () => move.fit());
    track.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            const { from, until } = move.aim();
            move.zoom(Math.exp(e.deltaY * 0.0018), (from + until) / 2);
        },
        { passive: false },
    );

    return {
        node,
        fill: (next) => {
            whole = next;
            lay();
            paint();
            look(move.now());
        },
        mark: (at) => {
            marks = at;
            paint();
        },
        look,
    };
};
