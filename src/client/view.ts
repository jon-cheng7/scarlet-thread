// The view: the span of years on screen. It glides towards where it's asked to go,
// and settles into the URL so a reload or a link opens the same span

import type { Dated, Year } from '../shared/data.ts';
import { spot } from './story.ts';
import { place } from './ticks.ts';

export type View = { from: Year; until: Year };

/** the fewest years the screen will narrow to */
const narrowest = 3;

const middle = (v: View): number => (v.from + v.until) / 2;
const span = (v: View): number => v.until - v.from;
const around = (centre: number, width: number): View => ({
    from: centre - width / 2,
    until: centre + width / 2,
});

export type Mover = {
    now: () => View;
    /** where it's gliding to, or where it is when still */
    aim: () => View;
    /** go to a view: gliding, or straight there for drags and pinches */
    go: (v: View, glide?: boolean) => void;
    /** widen (factor > 1) or narrow the view, keeping one year still under the pointer */
    zoom: (factor: number, at: Year, glide?: boolean) => void;
    pan: (years: number, glide?: boolean) => void;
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
        history.replaceState(null, '', url);
    };

    const step = (time: number): void => {
        const dt = last ? Math.min(time - last, 64) : 16;
        last = time;
        // centre moves straight; width moves in ratios, so zooming feels even at every scale
        const k = 1 - Math.exp(-dt / 90);
        const centre = middle(now) + (middle(goal) - middle(now)) * k;
        const ratio = Math.log(span(goal) / span(now));
        const width = span(now) * Math.exp(ratio * k);
        const done =
            Math.abs(middle(goal) - centre) < span(goal) * 0.0005 &&
            Math.abs(ratio) < 0.002;
        now = done ? goal : around(centre, width);
        draw(now);
        if (done) {
            frame = 0;
            last = 0;
            settle();
        } else frame = requestAnimationFrame(step);
    };

    const go = (v: View, glide = true): void => {
        goal = clamp(v);
        if (!glide) {
            now = goal;
            cancelAnimationFrame(frame);
            frame = 0;
            last = 0;
            draw(now);
            settle();
        } else if (!frame) frame = requestAnimationFrame(step);
    };

    return {
        now: () => now,
        aim: () => goal,
        go,
        zoom: (factor, at, glide = true) => {
            const base = glide ? goal : now;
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
                glide,
            );
        },
        pan: (years, glide = true) => {
            const base = glide ? goal : now;
            go({ from: base.from + years, until: base.until + years }, glide);
        },
        fit: () => go(world),
        reworld: (w, firm = false) => {
            world = w;
            hard = firm;
            go(now, false);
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
