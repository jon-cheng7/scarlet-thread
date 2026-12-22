// The timeline on a phone: time runs down a line, read by scrolling. Each entry's dot sits at its
// place in time, and its label beside it, pushed down clear of the one before. Only very long
// stretches squash, and break the line to say so. A collection stays shut, one row, until a tap
// opens it, its parts sliding out. A swipe from left to right, held, slides the timeline over to
// show round years on the line's left, and it slides back the moment the finger lifts

import type { Dated } from '../shared/data.ts';
import { button, el, time } from './dom.ts';
import { spot } from './story.ts';
import { yearLabel } from './ticks.ts';

const steady = matchMedia('(prefers-reduced-motion: reduce)');
const token = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** a timeline to show: its name and what it holds */
export type Strand = { id: string; title: string; entries: Dated[] };

/** a gap's years up to this many keep true distance; past it they squash, and the line breaks */
const knee = 600;
/** pixels to a year, on the true stretch */
const rate = 1;
/** round years closer than this in pixels leave room for fewer */
const markGap = 28;
/** room above the first dot */
const head = 24;
/** from a label's top to the middle of its first line, where its dot is level with it */
const rise = 18;

/** how far down a stretch of years reaches: true to scale up to the knee,
 * then squashed, so creation sits no more than a few screens above Abraham */
const reach = (years: number): number =>
    rate * Math.min(Math.max(years, 0), knee) +
    (years > knee ? 60 * Math.log(years / knee) : 0);

/** the steps round years may come in */
const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500]
    .flatMap((s) => [1, 1e3, 1e6, 1e9].map((m) => s * m))
    .sort((a, b) => a - b);

/** the round years strictly between two, a step apart: BC ones round as BC */
const roundYears = (from: number, until: number, step: number): number[] => {
    const out: number[] = [];
    // BC n is the year 1 - n
    for (
        let bc = Math.floor((1 - from) / step) * step;
        bc >= step && 1 - bc < until;
        bc -= step
    )
        if (1 - bc > from) out.push(1 - bc);
    for (
        let ad = Math.ceil(Math.max(from, 1) / step) * step;
        ad < until;
        ad += step
    )
        if (ad > from) out.push(ad);
    return out;
};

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

/** an entry's label and its dot: how tall the label is, and where the dot sits */
type Row = {
    e: Dated;
    node: HTMLElement;
    dot: HTMLElement;
    height: number;
    y: number;
};

export const scroll = (
    pick: (e: Dated) => void,
): {
    node: HTMLElement;
    fill: (strands: Strand[]) => void;
    mark: (id: string | undefined) => void;
} => {
    const tabs = el('div', 'st-scroll-tabs');
    /** the dots, the gaps' breaks and the round years, behind the labels */
    const marks = el('div', 'st-scroll-marks');
    marks.setAttribute('aria-hidden', 'true');
    /** the breaks and round years, drawn afresh with each layout */
    const years = el('div', 'st-scroll-years');
    const list = el('ol', 'st-scroll-list');
    const node = el('div', 'st-scroll', tabs, list);

    let strands: Strand[] = [];
    /** the tab open, by its timeline's id */
    let open = '';
    let marked: string | undefined;
    let rows: Row[] = [];

    const rowOf = (e: Dated): Row => {
        const b = button(
            '',
            () => {
                pick(e);
                if (!e.collection) return;
                if (unfolded.has(e.id)) unfolded.delete(e.id);
                else unfolded.add(e.id);
                layout();
            },
            'st-scroll-entry',
        );
        b.append(
            el('span', 'st-scroll-title', e.title),
            el('span', 'st-scroll-date', short(e)),
        );
        const li = el('li', 'st-scroll-row', b);
        const dot = el('div', 'st-scroll-dot');
        for (const [on, name] of [
            [e.collection, 'st-scroll-whole'],
            [e.partOf, 'st-scroll-part'],
            [(e.rank ?? 2) <= 1, 'st-scroll-key'],
        ] as const)
            if (on) {
                li.classList.add(name);
                dot.classList.add(name);
            }
        return {
            e,
            node: li,
            dot,
            height: 0,
            y: 0,
        };
    };

    /** a gap's break, if it's long, and the round years in it, between two dots */
    const markGapOf = (
        top: number,
        bottom: number,
        from: number,
        until: number,
    ): void => {
        const span = until - from;
        const height = bottom - top;
        const y = (year: number): number =>
            top + (height * reach(year - from)) / reach(span);
        const taken: number[] = [];
        if (span > knee) {
            const gap = el('div', 'st-scroll-gap');
            gap.style.top = `${top + 8}px`;
            gap.style.height = `${Math.max(height - 16, 0)}px`;
            const note = el('div', 'st-scroll-note', gapText(span));
            note.style.top = `${(top + bottom) / 2}px`;
            years.append(gap, note);
            taken.push((top + bottom) / 2);
        }
        // the finest step whose years all keep apart
        for (const step of steps) {
            if (span / step > height / markGap + 2) continue;
            const at = roundYears(from, until, step)
                .map((year) => ({ year, px: y(year) }))
                .filter(
                    ({ px }) =>
                        px > top + markGap / 2 && px < bottom - markGap / 2,
                );
            const apart = at.every(
                (m, i) =>
                    (i === 0 || m.px - at[i - 1]!.px >= markGap) &&
                    taken.every((t) => Math.abs(t - m.px) >= markGap),
            );
            if (!apart) continue;
            for (const { year, px } of at) {
                const mark = el(
                    'div',
                    'st-scroll-mark',
                    el('span', '', yearLabel(year)),
                );
                mark.style.top = `${px}px`;
                years.append(mark);
            }
            return;
        }
    };

    /** how tall each label is, at the width it has */
    const measure = (): void => {
        for (const r of rows) r.node.hidden = false;
        for (const r of rows) r.height = r.node.offsetHeight;
    };

    /** the collections opened */
    const unfolded = new Set<string>();
    /** the collections an entry sits in, nearest first */
    const wholesOf = (e: Dated): string[] => {
        const out: string[] = [];
        let id = e.partOf;
        while (id && !out.includes(id)) {
            out.push(id);
            id = rows.find((r) => r.e.id === id)?.e.partOf;
        }
        return out;
    };

    /** the rows showing, or on their way in */
    let showing = new Set<Row>();
    /** the row a part slides out of and back into: its collection's, if that shows */
    const homeOf = (r: Row): Row | undefined => {
        const home = rows.find((x) => x.e.id === r.e.partOf);
        return home && showing.has(home) ? home : undefined;
    };
    /** a row coming in, or going: out of its collection's row and back in, or else fading */
    const move = (r: Row, coming: boolean): void => {
        const home = homeOf(r);
        const away = {
            opacity: 0,
            translate: `0 ${home ? home.y - r.y : 0}px`,
        };
        const here = { opacity: 1, translate: '0 0' };
        const length = time(token('--st-calm'));
        for (const n of [r.node, r.dot]) {
            for (const a of n.getAnimations()) a.cancel();
            const anim = n.animate(coming ? [away, here] : [here, away], {
                duration: coming ? length : (length * 2) / 3,
                easing: token(coming ? '--st-ease-out' : '--st-ease-in'),
            });
            if (!coming)
                void anim.finished.then(
                    () => (n.hidden = !showing.has(r)),
                    () => {},
                );
        }
    };

    /** lay out afresh, rows coming and going moving unless it's quiet */
    const layout = (quiet = false): void => {
        const shown: Row[] = [];
        const was = showing;
        const moves = !quiet && !steady.matches;
        for (const r of rows) {
            if (wholesOf(r.e).every((id) => unfolded.has(id))) shown.push(r);
        }
        showing = new Set(shown);
        for (const r of rows) {
            const on = showing.has(r);
            if (on) r.node.hidden = r.dot.hidden = false;
            else if (!moves || !was.has(r)) r.node.hidden = r.dot.hidden = true;
        }
        years.replaceChildren();
        let y = head;
        let end: number | undefined;
        let last: Row | undefined;
        let bottom = -Infinity;
        for (const r of shown) {
            const w = r.e.when;
            if (last && end !== undefined) {
                const gap = Math.max(w.at - end, 0);
                y += reach(gap);
                if (gap > 0) markGapOf(last.y, y, end, w.at);
            }
            r.y = y;
            r.dot.style.top = `${y}px`;
            // pushed down clear of the label before
            const top = Math.max(y - rise, bottom);
            r.node.style.top = `${top}px`;
            bottom = top + r.height;
            end = Math.max(end ?? -Infinity, w.until ?? w.at);
            last = r;
        }
        // room past the last, to scroll it above the sheet
        marks.style.height = `${Math.max(bottom, y) + list.clientHeight * 0.55}px`;
        if (!moves) return;
        for (const r of rows)
            if (showing.has(r) !== was.has(r)) move(r, showing.has(r));
    };

    const draw = (): void => {
        const strand = strands.find((s) => s.id === open) ?? strands[0];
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
        rows = [...(strand?.entries ?? [])]
            .sort((a, b) => spot(a) - spot(b))
            .map(rowOf);
        marks.replaceChildren(years, ...rows.map((r) => r.dot));
        list.replaceChildren(
            marks,
            ...rows.map((r) => r.node),
            ...(strand
                ? []
                : [el('li', 'st-scroll-none', 'No timeline chosen')]),
        );
        showing = new Set();
        measure();
        layout(true);
        mark(marked);
    };

    /** light an entry's row and bring it into sight above the sheet */
    const mark = (id: string | undefined): void => {
        const was = rows.find((r) => r.e.id === marked);
        was?.node.classList.remove('st-on');
        was?.dot.classList.remove('st-on');
        marked = id;
        const r = rows.find((x) => x.e.id === id);
        // a part picked from elsewhere opens its collections
        const shut = r ? wholesOf(r.e).filter((x) => !unfolded.has(x)) : [];
        if (shut.length) {
            for (const x of shut) unfolded.add(x);
            layout();
        }
        if (!r) return;
        r.node.classList.add('st-on');
        r.dot.classList.add('st-on');
        const top = r.node.offsetTop - list.scrollTop;
        if (top < 0 || top > list.clientHeight * 0.4)
            list.scrollTo({
                top: r.node.offsetTop - list.clientHeight * 0.15,
                behavior: 'smooth',
            });
    };

    // the round years, only while a swipe from left to right is held
    let x = 0;
    let y = 0;
    const show = (on: boolean): void => {
        list.classList.toggle('st-dated', on);
    };
    list.addEventListener(
        'touchstart',
        (e) => {
            const t = e.touches[0];
            if (e.touches.length !== 1 || !t) return show(false);
            x = t.clientX;
            y = t.clientY;
        },
        { passive: true },
    );
    list.addEventListener(
        'touchmove',
        (e) => {
            const t = e.touches[0];
            if (e.touches.length !== 1 || !t) return;
            const across = t.clientX - x;
            if (across > 24 && across > 2 * Math.abs(t.clientY - y)) show(true);
        },
        { passive: true },
    );
    for (const type of ['touchend', 'touchcancel'] as const)
        list.addEventListener(type, () => show(false));
    // measured afresh once it has its width, as it may have been filled while hidden
    let width = 0;
    new ResizeObserver(() => {
        if (list.clientWidth === width) return;
        width = list.clientWidth;
        measure();
        layout(true);
    }).observe(list);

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
