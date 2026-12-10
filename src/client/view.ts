// The view: the span of years on screen. It moves on a spring towards where it's asked to go,
// so every move eases in and out, and settles into the URL so a reload or a link opens the same span

import type { Dated, Year } from '../shared/data.ts';
import { spot } from './story.ts';
import { place } from './ticks.ts';

const still = matchMedia('(prefers-reduced-motion: reduce)');

export type View = { from: Year; until: Year };

/** the fewest years the screen will narrow to */
const narrowest = 3;

const middle = (v: View): number => (v.from + v.until) / 2;
const span = (v: View): number => v.until - v.from;
const around = (centre: number, width: number): View => ({
    from: centre - width / 2,
    until: centre + width / 2,
});

/** how a move gets there: a glide, a close follow for a hand on it, or a jump */
export type Pace = 'glide' | 'follow' | 'jump';

/** each pace's spring, how quickly it pulls: a glide all but settles in about 0.4s, a follow in 0.15s */
const pull: Record<Exclude<Pace, 'jump'>, number> = { glide: 16, follow: 45 };

/** a critically damped spring after dt seconds, from where it is and how fast it's moving:
 * it eases in and out, never overshoots, and takes a new goal mid-move without a jolt */
const spring = (
    x: number,
    v: number,
    goal: number,
    w: number,
    dt: number,
): [x: number, v: number] => {
    const e = x - goal;
    const c = v + w * e;
    const d = Math.exp(-w * dt);
    return [goal + (e + c * dt) * d, (v - w * c * dt) * d];
};

export type Mover = {
    now: () => View;
    /** where it's moving to, or where it is when still */
    aim: () => View;
    go: (v: View, pace?: Pace) => void;
    /** widen (factor > 1) or narrow the view, keeping one year still under the pointer */
    zoom: (factor: number, at: Year, pace?: Pace) => void;
    pan: (years: number, pace?: Pace) => void;
    fit: () => void;
    /** change what there is to see, when datasets come and go; with `hard`, never look before its start */
    reworld: (w: View, hard?: boolean) => void;
};

/** a view that eases towards its goal and calls draw each frame it moves */
export const mover = (
    everything: View,
    start: View,
    draw: (v: View) => void,
): Mover => {
    let world = everything;
    /** the view may not start before the world does */
    let hard = false;
    let now = start;
    let goal = start;
    let frame = 0;
    let last = 0;
    let pace: Exclude<Pace, 'jump'> = 'glide';
    /** how fast the centre moves, in years a second, and the width, in its log a second */
    let speed = 0;
    let growth = 0;

    /** the most the screen will widen to: all there is, with a little room */
    const widest = (): number => span(world) * 1.1;

    const clamp = (v: View): View => {
        const width = Math.min(Math.max(span(v), narrowest), widest());
        let centre = Math.min(Math.max(middle(v), world.from), world.until);
        if (hard) centre = Math.max(centre, world.from + width / 2);
        return around(centre, width);
    };

    const settle = (): void => {
        const url = new URL(location.href);
        url.searchParams.set('from', String(Math.round(now.from)));
        url.searchParams.set('until', String(Math.round(now.until)));
        history.replaceState(history.state, '', url);
    };

    const step = (time: number): void => {
        const dt = (last ? Math.min(time - last, 64) : 16) / 1000;
        last = time;
        // centre moves straight; width moves in ratios, so zooming feels even at every scale
        const w = pull[pace];
        const [centre, v] = spring(middle(now), speed, middle(goal), w, dt);
        const [logWidth, g] = spring(
            Math.log(span(now)),
            growth,
            Math.log(span(goal)),
            w,
            dt,
        );
        speed = v;
        growth = g;
        const width = Math.exp(logWidth);
        const done =
            Math.abs(middle(goal) - centre) < span(goal) * 0.0005 &&
            Math.abs(Math.log(span(goal) / width)) < 0.002 &&
            Math.abs(speed) < span(goal) * 0.01 &&
            Math.abs(growth) < 0.02;
        if (done) speed = growth = 0;
        now = done ? goal : around(centre, width);
        draw(now);
        if (done) {
            frame = 0;
            last = 0;
            settle();
        } else frame = requestAnimationFrame(step);
    };

    const go = (v: View, how: Pace = 'glide'): void => {
        goal = clamp(v);
        // with motion reduced, it jumps
        if (how === 'jump' || still.matches) {
            now = goal;
            speed = growth = 0;
            cancelAnimationFrame(frame);
            frame = 0;
            last = 0;
            draw(now);
            settle();
        } else {
            pace = how;
            if (!frame) frame = requestAnimationFrame(step);
        }
    };

    return {
        now: () => now,
        aim: () => goal,
        go,
        zoom: (factor, at, how = 'glide') => {
            const base = how === 'jump' ? now : goal;
            // stop at the widest and narrowest views, or clamping the width would shift it sideways
            const f = Math.min(
                Math.max(factor, narrowest / span(base)),
                widest() / span(base),
            );
            go(
                {
                    from: at - (at - base.from) * f,
                    until: at + (base.until - at) * f,
                },
                how,
            );
        },
        pan: (years, how = 'glide') => {
            const base = how === 'jump' ? now : goal;
            go({ from: base.from + years, until: base.until + years }, how);
        },
        fit: () => go(world),
        reworld: (w, firm = false) => {
            world = w;
            hard = firm;
            go(now, 'jump');
        },
    };
};

/** everything some events cover, with a little room either side, in places on the axis */
export const spanOf = (events: Dated[]): View => {
    const years = events.flatMap((e) =>
        e.back !== undefined
            ? [spot(e)]
            : [
                  place(e.when.earliest ?? e.when.at),
                  place(e.when.latest ?? e.when.until ?? e.when.at),
              ],
    );
    // nothing placed yet: about Ussher's creation to the early church
    if (!years.length) return { from: -4100, until: 150 };
    const from = Math.min(...years);
    const until = Math.max(...years);
    const room = Math.max((until - from) * 0.04, 50);
    return { from: from - room, until: until + room };
};

/** the view in the URL, if it holds a sensible one */
export const fromUrl = (): View | undefined => {
    const params = new URLSearchParams(location.search);
    const from = Number(params.get('from'));
    const until = Number(params.get('until'));
    return params.has('from') &&
        params.has('until') &&
        Number.isFinite(from) &&
        Number.isFinite(until) &&
        until > from
        ? { from, until }
        : undefined;
};
