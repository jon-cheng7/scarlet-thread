// The timeline on a phone: time runs down the page, one entry to a row, read by scrolling.
// Long empty stretches shrink to a note of how long they were, and a second timeline has a tab

import type { Dated } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { spot } from './story.ts';
import { yearLabel } from './ticks.ts';

/** a timeline to show: its name and what it holds */
export type Strand = { id: string; title: string; entries: Dated[] };

/** a gap longer than this many years shrinks to a note */
const longGap = 40;

/** a date in short: the year, or the years it lasted */
const short = (e: Dated): string => {
    if (e.back !== undefined) return 'Undated';
    const w = e.when;
    const until = w.until !== undefined ? ` – ${yearLabel(w.until)}` : '';
    return `${w.rough ? 'c. ' : ''}${yearLabel(w.at)}${until}`;
};

/** how long a gap was, in words */
const gapText = (years: number): string => {
    const words = (n: number, unit: string): string =>
        `${Number((years / n).toPrecision(3))} ${unit} years`;
    if (years >= 1e9) return words(1e9, 'billion');
    if (years >= 1e6) return words(1e6, 'million');
    const round = years >= 1000 ? 100 : years >= 200 ? 50 : 10;
    return `${(Math.round(years / round) * round).toLocaleString('en-GB')} years`;
};

export const scroll = (
    pick: (e: Dated) => void,
): {
    node: HTMLElement;
    fill: (strands: Strand[]) => void;
    mark: (id: string | undefined) => void;
} => {
    const tabs = el('div', 'st-scroll-tabs');
    const list = el('ol', 'st-scroll-list');
    const node = el('div', 'st-scroll', tabs, list);

    let strands: Strand[] = [];
    /** the tab open, by its timeline's id */
    let open = '';
    let marked: string | undefined;
    /** each entry's row, by id */
    const rows = new Map<string, HTMLElement>();

    const row = (e: Dated): HTMLElement => {
        const r = el(
            'li',
            'st-scroll-row',
            el(
                'button',
                'st-scroll-entry',
                el('span', 'st-scroll-title', e.title),
                el('span', 'st-scroll-date', short(e)),
            ),
        );
        if (e.collection) r.classList.add('st-scroll-whole');
        if (e.partOf) r.classList.add('st-scroll-part');
        if ((e.rank ?? 2) <= 1) r.classList.add('st-scroll-key');
        const b = r.firstElementChild as HTMLButtonElement;
        b.type = 'button';
        b.addEventListener('click', () => pick(e));
        rows.set(e.id, r);
        return r;
    };

    const draw = (): void => {
        const strand = strands.find((s) => s.id === open) ?? strands[0];
        rows.clear();
        tabs.replaceChildren(
            ...(strands.length < 2
                ? []
                : strands.map((s) => {
                      const b = button(
                          s.title,
                          () => {
                              open = s.id;
                              draw();
                              list.scrollTop = 0;
                          },
                          'st-scroll-tab',
                      );
                      b.classList.toggle('st-on', s === strand);
                      return b;
                  })),
        );
        const sorted = [...(strand?.entries ?? [])].sort(
            (a, b) => spot(a) - spot(b),
        );
        const items: HTMLElement[] = [];
        let end: number | undefined;
        for (const e of sorted) {
            const w = e.when;
            if (end !== undefined && w.at - end > longGap)
                items.push(el('li', 'st-scroll-gap', gapText(w.at - end)));
            end = Math.max(end ?? -Infinity, w.until ?? w.at);
            items.push(row(e));
        }
        list.replaceChildren(...items);
        mark(marked);
    };

    /** light an entry's row and bring it into sight above the sheet */
    const mark = (id: string | undefined): void => {
        rows.get(marked ?? '')?.classList.remove('st-on');
        marked = id;
        const r = rows.get(id ?? '');
        if (!r) return;
        r.classList.add('st-on');
        const top = r.offsetTop - list.scrollTop;
        if (top < 0 || top > list.clientHeight * 0.4)
            list.scrollTo({
                top: r.offsetTop - list.clientHeight * 0.15,
                behavior: 'smooth',
            });
    };

    return {
        node,
        fill: (given) => {
            strands = given;
            if (!strands.some((s) => s.id === open))
                open = strands[0]?.id ?? '';
            draw();
        },
        mark,
    };
};
