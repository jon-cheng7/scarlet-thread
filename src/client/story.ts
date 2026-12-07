// Entries with no date under the chosen answers, set out in the order of the text on a dotted
// stretch of story, just before the first dated entry the text comes to after them, or the year
// they're placed near

import type { Dated, Event } from '../shared/data.ts';
import { place, tell } from './ticks.ts';

/** room for each undated entry, in places on the axis */
const step = 120;

/** where on the axis an event's dot sits */
export const spot = (e: Dated): number =>
    e.back !== undefined
        ? place(e.when.at) - e.back
        : place(e.when.until !== undefined ? e.when.at : e.when.at + 0.5);

/** the undated entries among `all`, each set in its stretch of story. Opens the stretches on
 * the axis, so call it before anything is placed */
export const story = (all: Event[], dated: Dated[]): Dated[] => {
    const settled = new Set(dated.map((e) => e.id));
    const first = (e: Event): number => e.verses[0]?.[0] ?? Infinity;
    // only entries with passages have a place in the text to follow
    const byText = dated
        .filter((e) => e.verses.length)
        .sort((a, b) => first(a) - first(b));
    const last = dated.length
        ? Math.max(...dated.map((e) => e.when.until ?? e.when.at)) + 1
        : 0;
    /** the undated entries, by the year their stretch comes before */
    const groups = new Map<number, Event[]>();
    for (const e of all
        .filter((x) => !settled.has(x.id))
        .sort((a, b) => first(a) - first(b))) {
        const before =
            e.near ?? byText.find((d) => first(d) > first(e))?.when.at ?? last;
        groups.set(before, [...(groups.get(before) ?? []), e]);
    }
    tell(
        [...groups].map(([before, list]) => ({
            before,
            width: step * (list.length + 1),
        })),
    );
    return [...groups].flatMap(([before, list]) =>
        list.map((e, i) => ({
            ...e,
            when: { at: before },
            back: step * (list.length - i),
        })),
    );
};
