// A map of some places, framed to fit them, with the places that have cards faint around them

import type { Card, Land, Spot } from '../shared/data.ts';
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
/** taller than this, there's no need of wider */
const tall = 14;
/** the room left round the places, as a share of theirs */
const room = 1.35;
/** the whole of the Bible's world, corner to corner */
const world = [flat(43, 10), flat(24, 51)];
/** between a dot and its name, and either side of a name */
const gap = 7;
const air = 3;

let drawn: Promise<Land> | undefined;

const svgns = 'http://www.w3.org/2000/svg';

/** it's an area, or a water */
const broad = (s: Spot): boolean => s.kind === 'Region' || s.kind === 'Water';

const holy = (s: Spot): boolean =>
    s.lat > 29.2 && s.lat < 33.7 && s.lon > 34 && s.lon < 36.8;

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
            Number(!!cardOf(b.id)) - Number(!!cardOf(a.id)) ||
            of.get(b.id)!.length - of.get(a.id)!.length,
    );
    for (const s of own) add(s, of.get(s.id)!);
    pins.sort(
        (a, b) =>
            Number(a.wide) - Number(b.wide) ||
            b.events.length - a.events.length,
    );
    // and what's around them
    for (const s of spots) if (!of.has(s.id) && cardOf(s.id)) add(s, []);

    const picture = document.createElementNS(svgns, 'svg');
    picture.setAttribute('preserveAspectRatio', 'none');
    picture.setAttribute('aria-hidden', 'true');
    const marks = el('div', 'st-map-pins');
    let out = false;
    const wider = button(
        '',
        () => {
            out = !out;
            lay();
        },
        'st-map-wider',
    );
    const node = el('div', 'st-map', marks, wider);
    node.prepend(picture);
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', 'Map');

    drawn ??= load<Land>('land.json');
    void drawn.then((l) => {
        for (const name of ['land', 'lakes', 'rivers'] as const) {
            const path = document.createElementNS(svgns, 'path');
            path.setAttribute('class', `st-map-${name}`);
            path.setAttribute('d', l[name]);
            picture.append(path);
        }
    });

    /** the part of the map to show: its middle, and how tall */
    const frame = (across: number): { x: number; y: number; h: number } => {
        const at = out ? world : own.map((s) => flat(s.lat, s.lon));
        const xs = at.map((p) => p[0]);
        const ys = at.map((p) => p[1]);
        const [l, r] = [Math.min(...xs), Math.max(...xs)];
        const [t, b] = [Math.min(...ys), Math.max(...ys)];
        const one = home === undefined ? undefined : own[0];
        const low = one ? (holy(one) ? local : abroad) : least;
        const spare = out ? 1 : room;
        return {
            x: (l + r) / 2,
            y: (t + b) / 2,
            h: Math.max(
                low * degree,
                (b - t) * spare,
                ((r - l) * spare) / across,
            ),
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

    let dots: { pin: Pin; b: HTMLElement; px: number; py: number }[] = [];
    const lay = (): void => {
        const W = node.clientWidth;
        const H = node.clientHeight;
        if (!W || !H) return;
        const { x, y, h } = frame(W / H);
        const w = (h * W) / H;
        picture.setAttribute('viewBox', `${x - w / 2} ${y - h / 2} ${w} ${h}`);
        wider.hidden = !out && h > tall * degree;
        wider.textContent = out ? 'Closer' : 'Wider';

        dots = pins.flatMap((pin) => {
            const px = ((pin.x - x) / w + 0.5) * W;
            const py = ((pin.y - y) / h + 0.5) * H;
            if (px < 8 || py < 8 || px > W - 8 || py > H - 8) return [];
            const b = markOf(pin);
            b.style.left = `${px}px`;
            b.style.top = `${py}px`;
            return [{ pin, b, px, py }];
        });
        marks.replaceChildren(...dots.map((d) => d.b));

        // each name goes where there's room for it, or hides till it's pointed at
        const taken: Box[] = dots
            .filter(({ pin }) => !pin.wide)
            .map(({ px, py }) => ({ x: px - 5, y: py - 5, w: 10, h: 10 }));
        if (!wider.hidden)
            taken.push({
                x: wider.offsetLeft,
                y: wider.offsetTop,
                w: wider.offsetWidth,
                h: wider.offsetHeight,
            });
        const inside = (b: Box): boolean =>
            b.x > 2 && b.y > 2 && b.x + b.w < W - 2 && b.y + b.h < H - 2;
        const sized = dots.map((d) => {
            const name = d.b.lastElementChild as HTMLElement;
            return { ...d, name, nw: name.offsetWidth, nh: name.offsetHeight };
        });
        for (const { pin, b, px, py, name, nw, nh } of sized) {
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
    new ResizeObserver(lay).observe(node);

    return {
        node,
        light: (event) => {
            const lit = (p: Pin): boolean =>
                event !== undefined && p.events.includes(event);
            node.classList.toggle('st-some', pins.some(lit));
            for (const { pin, b } of dots)
                b.classList.toggle('st-lit', lit(pin));
        },
    };
};
