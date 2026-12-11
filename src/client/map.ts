// A map of some places, framed to fit them, with the places that have cards faint around them.
// Scroll or pinch to zoom, and drag to move

import type { Card, Event, Land, Spot } from '../shared/data.ts';
import { degree, flat } from '../shared/map.ts';
import { button, el } from './dom.ts';
import { load } from './load.ts';

type Parts = {
    /** every place that can be shown */
    spots: Spot[];
    /** those this map is of, each with its events' ids */
    of: Map<string, string[]>;
    /** the one it's all about, if it's one */
    home?: string;
    cardOf: (id: string) => Card | undefined;
    open: (card: Card) => void;
    /** a place's events are pointed out, or none are */
    light: (events: string[] | undefined) => void;
    /** a place with no page of its own is pressed */
    press: (events: string[]) => void;
};

/** where to show for someone or somewhere, each place with its events' ids: a place itself, or
 * everywhere a person's events are */
export const whereabouts = (c: Card, of: Event[]): Map<string, string[]> => {
    if (c.place) return new Map([[c.id, of.map((e) => e.id)]]);
    const at = new Map<string, string[]>();
    for (const e of of)
        for (const p of e.places) at.set(p, [...(at.get(p) ?? []), e.id]);
    return at;
};

export type Chart = {
    node: HTMLElement;
    /** point out an event's places, or none */
    light: (event: string | undefined) => void;
};

/** places so close they're one on the map */
type Pin = {
    title: string;
    others: string[];
    card?: Card;
    x: number;
    y: number;
    /** an area, named across with no dot */
    wide: boolean;
    unsure: boolean;
    events: string[];
    home: boolean;
};

/** how near two places are told as one, in degrees */
const close = 0.03;
/** how tall a view is at least, in degrees: of many places, one in the Holy Land, one abroad */
const least = 1.6;
const local = 2.6;
const abroad = 9;
/** the closest in it goes, in degrees tall: any two dots then stand apart */
const closest = 0.5;
/** the room left round the places, as a share of theirs */
const room = 1.35;
/** the whole of the Bible's world, corner to corner */
const world = [flat(43, 10), flat(24, 51)];
/** where the land that's drawn runs out, corner to corner */
const ends = [flat(51, -19), flat(3, 69)] as const;
/** how far a press may stray and still be a click */
const slop = 4;
/** between a dot and its name, and either side of a name */
const gap = 7;
const air = 3;

const still = matchMedia('(prefers-reduced-motion: reduce)');

let drawn: Promise<Land> | undefined;
/** how many have been drawn, to tell their parts apart */
let made = 0;

const svgns = 'http://www.w3.org/2000/svg';

/** it's an area, or a water */
const broad = (s: Spot): boolean => s.kind === 'Region' || s.kind === 'Water';

const holy = (s: Spot): boolean =>
    s.lat > 29.2 && s.lat < 33.7 && s.lon > 34 && s.lon < 36.8;

/** the part of the map to show: its middle, and how tall */
type Frame = { x: number; y: number; h: number };

type Box = { x: number; y: number; w: number; h: number };
const meet = (a: Box, b: Box): boolean =>
    a.x < b.x + b.w + air &&
    b.x < a.x + a.w + air &&
    a.y < b.y + b.h &&
    b.y < a.y + a.h;

/** undefined when it's not known where any of the places are */
export const chart = ({
    spots,
    of,
    home,
    cardOf,
    open,
    light,
    press,
}: Parts): Chart | undefined => {
    const own = spots.filter((s) => of.has(s.id));
    if (!own.length) return undefined;

    /** there's more to it than where it is */
    const known = (s: Spot): boolean => {
        const c = cardOf(s.id);
        return !!c && !c.bare;
    };
    const pins: Pin[] = [];
    const add = (s: Spot, events: string[]): void => {
        const [x, y] = flat(s.lat, s.lon);
        const card = cardOf(s.id);
        const same = pins.find(
            (p) =>
                p.wide === broad(s) &&
                Math.hypot(p.x - x, p.y - y) < close * degree,
        );
        if (same) {
            if (same.title !== s.name && !same.others.includes(s.name))
                same.others.push(s.name);
            same.card ??= card;
            same.events = [...new Set([...same.events, ...events])];
            return;
        }
        pins.push({
            title: card?.title ?? s.name,
            others: [],
            card,
            x,
            y,
            wide: broad(s),
            unsure: !!s.unsure,
            events,
            home: s.id === home,
        });
    };
    // where several are one, the best known gives its name
    own.sort(
        (a, b) =>
            Number(known(b)) - Number(known(a)) ||
            of.get(b.id)!.length - of.get(a.id)!.length,
    );
    for (const s of own) add(s, of.get(s.id)!);
    pins.sort(
        (a, b) =>
            Number(a.wide) - Number(b.wide) ||
            b.events.length - a.events.length,
    );
    // and what's around them
    for (const s of spots) if (!of.has(s.id) && known(s)) add(s, []);

    const picture = document.createElementNS(svgns, 'svg');
    picture.setAttribute('preserveAspectRatio', 'none');
    picture.setAttribute('aria-hidden', 'true');
    const marks = el('div', 'st-map-pins');
    const tool = (
        d: string,
        title: string,
        onClick: () => void,
    ): HTMLElement => {
        const b = button('', onClick, 'st-map-tool');
        b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
        b.title = title;
        b.setAttribute('aria-label', title);
        return b;
    };
    const closer = tool('M8 3v10M3 8h10', 'Closer', () => zoom(1 / 1.8));
    const wider = tool('M3 8h10', 'Wider', () => zoom(1.8));
    const again = tool(
        'M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4M12.5 8a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0',
        'Back to how it was',
        () => {
            moved = false;
            goal = fitted();
            roll();
        },
    );
    const tools = el('div', 'st-map-tools', again, closer, wider);
    const node = el('div', 'st-map', marks, tools);
    node.prepend(picture);
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', 'Map');

    /** the regions' washes, by id */
    const washed = new Map<string, SVGGElement>();
    drawn ??= load<Land>('land.json');
    void drawn.then((l) => {
        const draw = (d: string, name = ''): SVGPathElement => {
            const path = document.createElementNS(svgns, 'path');
            if (name) path.setAttribute('class', `st-map-${name}`);
            path.setAttribute('d', d);
            return path;
        };
        // a region's wash stops at the coast
        const coast = document.createElementNS(svgns, 'clipPath');
        coast.id = `st-map-coast-${++made}`;
        const edge = draw(l.land);
        edge.setAttribute('clip-rule', 'evenodd');
        coast.append(edge);
        const washes = document.createElementNS(svgns, 'g');
        washes.setAttribute('clip-path', `url(#${coast.id})`);
        for (const { id } of own) {
            const bands = l.areas[id];
            if (!bands) continue;
            const g = document.createElementNS(svgns, 'g');
            g.setAttribute('class', 'st-map-wash');
            g.classList.toggle('st-home', id === home);
            g.append(...bands.map((d) => draw(d)));
            washes.append(g);
            washed.set(id, g);
        }
        picture.append(
            coast,
            draw(l.land, 'land'),
            washes,
            draw(l.lakes, 'lakes'),
            draw(l.rivers, 'rivers'),
        );
        if (!washed.size) return;
        const credit = el('a', 'st-map-credit', 'Regions: OpenBible.info');
        credit.href = 'https://www.openbible.info/geo/';
        credit.target = '_blank';
        credit.rel = 'noopener';
        credit.title = 'CC BY 4.0, adapted';
        credit.draggable = false;
        node.append(credit);
    });

    const spread = own.flatMap((s): [number, number][] =>
        s.id === home && s.box
            ? [
                  [s.box[0], s.box[1]],
                  [s.box[2], s.box[3]],
              ]
            : [flat(s.lat, s.lon)],
    );
    /** corners of the smallest box round some points */
    const round = (
        at: [number, number][],
    ): { l: number; r: number; t: number; b: number } => {
        const xs = at.map((p) => p[0]);
        const ys = at.map((p) => p[1]);
        return {
            l: Math.min(...xs),
            r: Math.max(...xs),
            t: Math.min(...ys),
            b: Math.max(...ys),
        };
    };
    /** how wide it is to its height */
    const across = (): number => node.clientWidth / node.clientHeight;

    /** framed to fit its places */
    const fitted = (): Frame => {
        const { l, r, t, b } = round(spread);
        const one = home === undefined ? undefined : own[0];
        const low = one ? (one.box || holy(one) ? local : abroad) : least;
        return {
            x: (l + r) / 2,
            y: (t + b) / 2,
            h: Math.max(
                low * degree,
                (b - t) * room,
                ((r - l) * room) / across(),
            ),
        };
    };
    /** the widest it goes: the whole of the Bible's world, or its places if they're wider */
    const widest = (): number => {
        const { l, r, t, b } = round(world);
        return Math.max(b - t, (r - l) / across(), fitted().h);
    };
    /** kept between the widest and the closest, over the Bible's world, and off the land's edges */
    const kept = ({ x, y, h }: Frame): Frame => {
        const tall = Math.max(closest * degree, Math.min(widest(), h));
        const { l, r, t, b } = round([...world, ...spread]);
        const within = (
            n: number,
            low: number,
            high: number,
            edges: [number, number],
            half: number,
        ): number => {
            const [a, z] = [edges[0] + half, edges[1] - half];
            const m = Math.max(low, Math.min(high, n));
            return a > z ? (a + z) / 2 : Math.max(a, Math.min(z, m));
        };
        return {
            x: within(x, l, r, [ends[0][0], ends[1][0]], (tall * across()) / 2),
            y: within(y, t, b, [ends[0][1], ends[1][1]], tall / 2),
            h: tall,
        };
    };

    const markOf = (pin: Pin): HTMLElement => {
        const b = button(
            '',
            () => {
                if (pin.card && !pin.home) open(pin.card);
                else press(pin.events);
            },
            'st-map-pin',
        );
        const n = pin.events.length;
        b.classList.toggle('st-wide', pin.wide);
        b.classList.toggle('st-unsure', pin.unsure);
        b.classList.toggle('st-home', pin.home);
        b.classList.toggle('st-around', !n && !pin.home);
        if (!pin.wide) {
            const dot = el('i');
            // busier ones a little larger
            const size = pin.home
                ? 8
                : n
                  ? Math.min(4 + Math.sqrt(n) * 0.75, 7)
                  : 3;
            dot.style.width = dot.style.height = `${size}px`;
            b.append(dot);
        }
        b.append(el('span', 'st-map-name', pin.title));
        b.title = [
            [pin.title, ...pin.others].join(', '),
            n ? `${n} event${n === 1 ? '' : 's'}` : '',
            pin.unsure ? 'its place is uncertain' : '',
        ]
            .filter(Boolean)
            .join(' · ');
        if (n && !pin.home) {
            const on = (): void => light(pin.events);
            const off = (): void => light(undefined);
            b.addEventListener('pointerenter', on);
            b.addEventListener('focus', on);
            b.addEventListener('pointerleave', off);
            b.addEventListener('blur', off);
        }
        return b;
    };
    const dots = pins.map((pin) => {
        const b = markOf(pin);
        return { pin, b, name: b.lastElementChild as HTMLElement };
    });
    marks.append(...dots.map((d) => d.b));
    /** each name's size, once it's on screen */
    let sizes: { w: number; h: number }[] | undefined;

    /** where it is, and where it's going; moved by hand, it's no longer fitted */
    let now: Frame = { x: 0, y: 0, h: 1 };
    let goal = now;
    let moved = false;

    const lay = (): void => {
        const W = node.clientWidth;
        const H = node.clientHeight;
        if (!W || !H) return;
        sizes ??= dots.map(({ name }) => ({
            w: name.offsetWidth,
            h: name.offsetHeight,
        }));
        const { x, y, h } = now;
        const w = (h * W) / H;
        picture.setAttribute('viewBox', `${x - w / 2} ${y - h / 2} ${w} ${h}`);
        again.hidden = !moved;

        const seen = dots.flatMap((d, i) => {
            const px = ((d.pin.x - x) / w + 0.5) * W;
            const py = ((d.pin.y - y) / h + 0.5) * H;
            d.b.hidden = px < 8 || py < 8 || px > W - 8 || py > H - 8;
            if (d.b.hidden) return [];
            d.b.style.left = `${px}px`;
            d.b.style.top = `${py}px`;
            return [{ ...d, px, py, size: sizes![i]! }];
        });

        // each name goes where there's room for it, or hides till it's pointed at
        const taken: Box[] = seen
            .filter(({ pin }) => !pin.wide)
            .map(({ px, py }) => ({ x: px - 5, y: py - 5, w: 10, h: 10 }));
        taken.push({
            x: tools.offsetLeft,
            y: tools.offsetTop,
            w: tools.offsetWidth,
            h: tools.offsetHeight,
        });
        const inside = (b: Box): boolean =>
            b.x > 2 && b.y > 2 && b.x + b.w < W - 2 && b.y + b.h < H - 2;
        for (const { pin, b, px, py, name, size } of seen) {
            const { w: nw, h: nh } = size;
            const sides: [number, number][] = pin.wide
                ? [[-nw / 2, -nh / 2]]
                : [
                      [gap, -nh / 2],
                      [-gap - nw, -nh / 2],
                      [-nw / 2, -gap - nh],
                      [-nw / 2, gap],
                  ];
            const boxes = sides.map(([dx, dy]) => ({
                x: px + dx,
                y: py + dy,
                w: nw,
                h: nh,
            }));
            const free = boxes.findIndex(
                (box) => inside(box) && !taken.some((t) => meet(box, t)),
            );
            const i = free >= 0 ? free : Math.max(boxes.findIndex(inside), 0);
            if (free >= 0 || pin.home) taken.push(boxes[i]!);
            // a faint area has only its name to show
            b.hidden = free < 0 && pin.wide && !pin.events.length;
            b.classList.toggle('st-mute', free < 0 && !pin.home);
            name.style.left = `${sides[i]![0]}px`;
            name.style.top = `${sides[i]![1]}px`;
        }
    };

    let rolling = 0;
    /** ease to where it's going */
    const roll = (): void => {
        goal = kept(goal);
        const out = widest();
        // zoomed in, a finger moves the map; otherwise it can scroll the page
        node.classList.toggle('st-in', goal.h < fitted().h * 0.98);
        (closer as HTMLButtonElement).disabled =
            goal.h <= closest * degree * 1.01;
        (wider as HTMLButtonElement).disabled = goal.h >= out * 0.99;
        if (rolling) return;
        const step = (): void => {
            // all three by the same share, so the spot under the pointer stays there
            const by = still.matches ? 1 : 0.3;
            const near = (a: number, b: number): number => a + (b - a) * by;
            const next = {
                x: near(now.x, goal.x),
                y: near(now.y, goal.y),
                h: near(now.h, goal.h),
            };
            const off =
                Math.abs(next.x - goal.x) +
                Math.abs(next.y - goal.y) +
                Math.abs(next.h - goal.h);
            const done = off < goal.h * 0.001;
            now = done ? goal : next;
            lay();
            rolling = done ? 0 : requestAnimationFrame(step);
        };
        rolling = requestAnimationFrame(step);
    };

    /** a point on the map's face, as shares of it from the middle */
    const face = (e: {
        clientX: number;
        clientY: number;
    }): [number, number] => {
        const r = node.getBoundingClientRect();
        return [
            (e.clientX - r.left) / r.width - 0.5,
            (e.clientY - r.top) / r.height - 0.5,
        ];
    };
    /** widen (more than 1) or narrow the view, about a point on its face */
    const zoom = (by: number, [fx, fy]: [number, number] = [0, 0]): void => {
        const h = kept({ ...goal, h: goal.h * by }).h;
        goal = {
            x: goal.x + fx * (goal.h - h) * across(),
            y: goal.y + fy * (goal.h - h),
            h,
        };
        moved = true;
        roll();
    };

    node.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            const lines = e.deltaMode === 1 ? 16 : 1;
            zoom(Math.exp(e.deltaY * lines * 0.002), face(e));
        },
        { passive: false },
    );

    /** the fingers down, or the mouse, where each was last */
    const held = new Map<number, [number, number]>();
    let pressed: [number, number] = [0, 0];
    let dragging = false;
    node.addEventListener('pointerdown', (e) => {
        if (e.button || (e.target instanceof Node && tools.contains(e.target)))
            return;
        if (!held.size) {
            pressed = [e.clientX, e.clientY];
            dragging = false;
        }
        held.set(e.pointerId, face(e));
    });
    node.addEventListener('pointermove', (e) => {
        const was = held.get(e.pointerId);
        if (!was) return;
        if (!dragging) {
            const far = Math.hypot(
                e.clientX - pressed[0],
                e.clientY - pressed[1],
            );
            if (held.size < 2 && far < slop) return;
            dragging = true;
        }
        node.setPointerCapture(e.pointerId);
        const at = face(e);
        held.set(e.pointerId, at);
        const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
        const share = other ? 0.5 : 1;
        if (other) {
            const apart = ([x, y]: [number, number]): number =>
                Math.hypot((x - other[0]) * across(), y - other[1]);
            zoom(Math.max(apart(was), 0.01) / Math.max(apart(at), 0.01), [
                (at[0] + other[0]) / 2,
                (at[1] + other[1]) / 2,
            ]);
        }
        goal = {
            x: goal.x - (at[0] - was[0]) * share * goal.h * across(),
            y: goal.y - (at[1] - was[1]) * share * goal.h,
            h: goal.h,
        };
        moved = true;
        // it keeps up with the hand
        goal = kept(goal);
        now = goal;
        roll();
    });
    const drop = (e: PointerEvent): void => void held.delete(e.pointerId);
    node.addEventListener('pointerup', drop);
    node.addEventListener('pointercancel', drop);
    // let go before it was ever captured, it may be let go elsewhere
    node.addEventListener('pointerleave', (e) => {
        if (!node.hasPointerCapture(e.pointerId)) drop(e);
    });

    new ResizeObserver(() => {
        if (!node.clientWidth || !node.clientHeight) return;
        goal = kept(moved ? goal : fitted());
        now = goal;
        roll();
        lay();
    }).observe(node);

    return {
        node,
        light: (event) => {
            const lit = (p: Pin): boolean =>
                event !== undefined && p.events.includes(event);
            node.classList.toggle('st-some', pins.some(lit));
            for (const { pin, b } of dots)
                b.classList.toggle('st-lit', lit(pin));
            for (const [id, g] of washed)
                g.classList.toggle(
                    'st-lit',
                    event !== undefined && !!of.get(id)?.includes(event),
                );
        },
    };
};
