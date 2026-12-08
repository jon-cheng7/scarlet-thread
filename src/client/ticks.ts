// The axis: where a year sits on it, which round years get a tick, and how a year reads.
// Before deepFrom, time is compressed, so billions of years fit without squashing the rest,
// stretches of undated story open up just before the years they lead into, and long empty
// stretches fold away

import type { Year } from '../shared/data.ts';
import type { View } from './view.ts';

/** a year as people say it: -1445 is '1446 BC', 70 is 'AD 70', and deep time in words */
export const yearLabel = (year: Year): string => {
    if (year > 0) return `AD ${year}`;
    const bc = 1 - year;
    const words = (n: number, unit: string): string =>
        `${Number((bc / n).toPrecision(3))} ${unit} BC`;
    if (bc >= 1e9) return words(1e9, 'billion');
    if (bc >= 1e6) return words(1e6, 'million');
    return bc >= 10_000 ? `${bc.toLocaleString('en-GB')} BC` : `${bc} BC`;
};

/** before this year the axis is compressed: each tenfold step further back takes the same room */
export const deepFrom = -10_000;
/** the room one tenfold step takes, in years' worth of axis */
const tenfold = 420;

/** a year on the axis before any stories make room: itself, or squeezed when it's deep time */
const squeeze = (year: Year): number =>
    year >= deepFrom
        ? year
        : deepFrom - tenfold * Math.log10(1 + (deepFrom - year) / 1000);

const unsqueeze = (at: number): Year =>
    at >= deepFrom
        ? at
        : deepFrom - 1000 * (10 ** ((deepFrom - at) / tenfold) - 1);

/** a stretch with no events longer than this folds */
const foldOver = 5000;
/** the years kept at either end of a fold, before it starts to squeeze */
const rim = 500;
/** the room a fold takes, in years' worth of axis */
const foldRoom = 400;

/** a fold: the years from and until it squeezes into foldRoom */
type Fold = { from: Year; until: Year };
/** the folds now made, latest first */
let folds: Fold[] = [];

/** fold every stretch of time with no events longer than foldOver, given the events' spans.
 * Deep time is squeezed already, so only years after deepFrom fold */
export const fold = (spans: { from: Year; until: Year }[]): void => {
    const sorted = [...spans].sort((a, b) => a.from - b.from);
    folds = [];
    let end = -Infinity;
    for (const s of sorted) {
        const from = Math.max(end, deepFrom);
        if (s.from - from > foldOver)
            folds.unshift({ from: from + rim, until: s.from - rim });
        end = Math.max(end, s.until + 1);
    }
};

/** a year on the axis, squeezed and folded, before stories make room. Each fold pulls
 * everything before it forward */
const bend = (year: Year): number =>
    folds.reduce((at, f) => {
        const k = foldRoom / (f.until - f.from);
        return year >= f.until
            ? at
            : year >= f.from
              ? at + (f.until - year) * (1 - k)
              : at + f.until - f.from - foldRoom;
    }, squeeze(year));

const unbend = (at: number): Year => {
    let shift = 0;
    for (const f of folds) {
        if (at >= f.until + shift) return unsqueeze(at - shift);
        const from = f.until + shift - foldRoom;
        if (at >= from)
            return (
                f.until -
                ((f.until + shift - at) * (f.until - f.from)) / foldRoom
            );
        shift += f.until - f.from - foldRoom;
    }
    return unsqueeze(at - shift);
};

/** a stretch of undated story: it sits just before a year, this many places wide */
export type Story = { before: Year; width: number };
/** the stretches now open, earliest first */
let stories: Story[] = [];

/** open the stretches of undated story; everything before each one moves back to make room */
export const tell = (s: Story[]): void => {
    stories = [...s].sort((a, b) => a.before - b.before);
};

/** where a year sits on the axis */
export const place = (year: Year): number =>
    stories.reduce(
        (at, s) => (year < s.before ? at - s.width : at),
        bend(year),
    );

/** the year at a point on the axis; inside a story, the year it comes before */
export const unplace = (at: number): Year => {
    let shift = 0;
    for (let i = stories.length - 1; i >= 0; i--) {
        const s = stories[i]!;
        const end = bend(s.before) - shift;
        if (at >= end) return unbend(at + shift);
        if (at >= end - s.width) return s.before;
        shift += s.width;
    }
    return unbend(at + shift);
};

/** the folds, from and until in places, with the years each folds away */
export const folded = (): { from: number; until: number; years: number }[] =>
    folds.map((f) => ({
        from: place(f.from),
        until: place(f.until),
        years: f.until - f.from,
    }));

/** the stretches of story, from and until, in places */
export const stretches = (): { from: number; until: number }[] =>
    stories.map((s) => {
        const until = place(s.before);
        return { from: until - s.width, until };
    });

/** the deep-time years worth a tick, counted BC */
const deepTicks = [20_000, 50_000, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];

export type Tick = { year: Year; label: string; major: boolean };

const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/** round BC and AD years across the view, far enough apart for their labels. The view is in
 * places on the axis, not years, and `year` in each tick is its place */
export const ticks = (view: View, width: number, gap = 96): Tick[] => {
    const years = {
        from: Math.max(unplace(view.from), deepFrom),
        until: Math.max(unplace(view.until), deepFrom),
    };
    const perYear = width / (view.until - view.from);
    const out = plain(years, perYear, gap)
        .filter(
            (t) =>
                t.year >= deepFrom &&
                !folds.some((f) => t.year > f.from && t.year < f.until),
        )
        .map((t) => ({ ...t, year: place(t.year) }));
    if (view.from >= place(deepFrom)) return out;
    const perPlace = width / (view.until - view.from);
    let last = place(deepFrom);
    for (const bc of deepTicks) {
        const at = place(1 - bc);
        if (at < view.from) break;
        if ((last - at) * perPlace < gap || at > view.until) continue;
        out.push({ year: at, label: yearLabel(1 - bc), major: true });
        last = at;
    }
    return out;
};

const plain = (view: View, perYear: number, gap: number): Tick[] => {
    const step = steps.find((s) => s * perYear >= gap) ?? 1000;
    const major = step * (step === 25 || step === 250 ? 4 : 5);
    const out: Tick[] = [];
    // BC years are counted down, so round them as BC numbers: 1000 BC, not 1001 BC
    for (
        let bc = Math.ceil((1 - view.until) / step) * step;
        bc <= 1 - view.from;
        bc += step
    )
        if (bc > 0)
            out.push({
                year: 1 - bc,
                label: yearLabel(1 - bc),
                major: bc % major === 0,
            });
    for (
        let ad = Math.max(step, Math.ceil(view.from / step) * step);
        ad <= view.until;
        ad += step
    )
        out.push({ year: ad, label: `AD ${ad}`, major: ad % major === 0 });
    return out;
};
