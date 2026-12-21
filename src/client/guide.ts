// The guide on a phone: the canvas timeline taken stop to stop. A long step flies the view out
// over the distance, then in on the next stop, as close as the thumb wheel at the edge says

import type { Dated } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { spot } from './story.ts';
import { phoneSize } from './timeline.ts';
import type { Mover, View } from './view.ts';

/** a tour: its name and its stops, in time */
export type Tour = { title: string; stops: Dated[] };

export type Guide = {
    node: HTMLElement;
    fill: (tour: Tour) => void;
    /** the entry picked, so a step goes on from it; none once let go */
    mark: (e: Dated | undefined) => void;
};

/** how close the wheel brings the view, closest first: so many places on the axis across the
 * screen, before the phone's smaller drawing widens it. The last is wider than there is, so the view trims it to everything */
const levels = [
    { title: 'A lifetime', width: 100 },
    { title: 'Centuries', width: 400 },
    { title: 'An age', width: 1200 },
    { title: 'Millennia', width: 4000 },
    { title: 'All of it', width: 1e7 },
];
/** the drag that turns the wheel one level */
const detent = 32;
/** how long a long step stays pulled out before it closes in, in ms */
const over = 550;

const still = matchMedia('(prefers-reduced-motion: reduce)');

export const guide = (move: Mover, go: (e: Dated) => void): Guide => {
    let tour: Tour = { title: '', stops: [] };
    let picked: Dated | undefined;
    let level = 1;
    let timer = 0;

    /** the view at the wheel's level, around a place */
    const around = (centre: number): View => {
        // drawn smaller, so the same crowding spans more years
        const width = levels[level]!.width / phoneSize;
        return { from: centre - width / 2, until: centre + width / 2 };
    };

    /** glide to a stop, pulling out first when it's far off */
    const fly = (e: Dated): void => {
        clearTimeout(timer);
        const to = around(spot(e));
        const now = move.aim();
        const width = now.until - now.from;
        const far =
            Math.abs(spot(e) - (now.from + now.until) / 2) > width * 1.5;
        if (!far || still.matches) return move.go(to);
        const from = Math.min(now.from, to.from);
        const until = Math.max(now.until, to.until);
        const room = (until - from) * 0.08;
        move.go({ from: from - room, until: until + room });
        timer = window.setTimeout(() => move.go(to), over);
    };

    /** the stop a step goes to: the next or last on the tour, or the nearest in time from an
     * entry off it */
    const next = (by: 1 | -1): Dated | undefined => {
        const { stops } = tour;
        if (!picked) return by > 0 ? stops[0] : undefined;
        const id = picked.id;
        const i = stops.findIndex((s) => s.id === id);
        if (i >= 0) return stops[i + by];
        const here = spot(picked);
        return by > 0
            ? stops.find((s) => spot(s) > here)
            : stops.filter((s) => spot(s) < here).at(-1);
    };
    const step = (by: 1 | -1): void => {
        const e = next(by);
        if (!e) return;
        go(e);
        fly(e);
    };

    const back = button('', () => step(-1), 'st-guide-step');
    back.setAttribute('aria-label', 'Previous stop');
    const on = button('', () => step(1), 'st-guide-step st-guide-on');
    on.setAttribute('aria-label', 'Next stop');
    const title = el('span', 'st-guide-title');
    const count = el('span', 'st-guide-count');

    const paint = (): void => {
        const { stops } = tour;
        const id = picked?.id;
        const i = stops.findIndex((s) => s.id === id);
        title.textContent = tour.title;
        count.textContent =
            i >= 0 ? `${i + 1} of ${stops.length}` : `${stops.length} stops`;
        back.disabled = !next(-1);
        on.disabled = !next(1);
    };

    // the wheel: dragged up to come closer, down to stand back, a level each notch
    const name = el('span', 'st-guide-level');
    const wheel = el('div', 'st-guide-wheel', name);
    wheel.tabIndex = 0;
    wheel.setAttribute('role', 'slider');
    wheel.setAttribute('aria-label', 'Zoom');
    wheel.setAttribute('aria-valuemin', '0');
    wheel.setAttribute('aria-valuemax', String(levels.length - 1));

    const turn = (to: number): void => {
        const was = level;
        level = Math.min(Math.max(to, 0), levels.length - 1);
        name.textContent = levels[level]!.title;
        wheel.setAttribute('aria-valuenow', String(level));
        wheel.setAttribute('aria-valuetext', levels[level]!.title);
        if (level === was) return;
        navigator.vibrate?.(6);
        clearTimeout(timer);
        // around the pick while it's in sight, or else where the view is
        const now = move.aim();
        const at = picked && spot(picked);
        move.go(
            around(
                at !== undefined && at > now.from && at < now.until
                    ? at
                    : (now.from + now.until) / 2,
            ),
        );
    };
    turn(level);

    let start = 0;
    let from = 0;
    /** how far the ridges have rolled, in px */
    let rolled = 0;
    let rolling = 0;
    wheel.addEventListener('pointerdown', (e) => {
        wheel.setPointerCapture(e.pointerId);
        start = e.clientY;
        from = level;
        rolling = rolled;
        wheel.classList.add('st-turning');
    });
    wheel.addEventListener('pointermove', (e) => {
        if (!wheel.hasPointerCapture(e.pointerId)) return;
        const dy = e.clientY - start;
        rolled = rolling + dy;
        wheel.style.setProperty('--st-rolled', `${rolled}px`);
        turn(from + Math.round(dy / detent));
    });
    const release = (): void => wheel.classList.remove('st-turning');
    wheel.addEventListener('pointerup', release);
    wheel.addEventListener('pointercancel', release);
    wheel.addEventListener('keydown', (e) => {
        const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        turn(level + by);
    });

    const node = el(
        'div',
        'st-guide',
        back,
        el('p', 'st-guide-says', title, count),
        on,
        wheel,
    );
    paint();

    return {
        node,
        fill: (t) => {
            tour = t;
            paint();
        },
        mark: (e) => {
            picked = e;
            paint();
        },
    };
};
