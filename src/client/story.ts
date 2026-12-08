// Entries with no date under the chosen answers. They're reported as undated, but hover over
// a rough year to keep them in their place in the story: the year in their `near`, or else the
// year of the first dated entry the text comes to after them

import type { Dated, Event } from '../shared/data.ts';
import { place } from './ticks.ts';

/** where on the axis an event's dot sits: the middle of its month if it has one, else of its year,
 * or of its first year for one that lasts, so it keeps its turn among others that year; a period's at its
 * middle. A collection sits at its start, so it leads its parts */
export const spot = (e: Dated): number =>
    e.back !== undefined
        ? place(e.when.at) - e.back
        : e.period && e.when.until !== undefined
          ? (place(e.when.at) + place(e.when.until + 1)) / 2
          : place(
                e.when.at +
                    (e.when.month === undefined
                        ? 0.5
                        : (e.when.month - 0.5) / 12),
            );

/** the undated entries among `all`, each hovering at its rough year, those sharing one in the
 * order of the text */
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
    /** the undated entries, by the year they hover at */
    const groups = new Map<number, Event[]>();
    for (const e of all
        .filter((x) => !settled.has(x.id))
        .sort((a, b) => first(a) - first(b))) {
        const near =
            e.near ?? byText.find((d) => first(d) > first(e))?.when.at ?? last;
        groups.set(near, [...(groups.get(near) ?? []), e]);
    }
    // a hair apart, so those at one year keep the text's order
    return [...groups].flatMap(([near, list]) =>
        list.map((e, i) => ({
            ...e,
            when: { at: near },
            back: list.length - 1 - i,
        })),
    );
};
