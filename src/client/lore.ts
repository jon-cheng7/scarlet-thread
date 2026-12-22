// The bank: a page of every person and place with a card, in the order the story meets
// them or by name. Each opens out to a page of its own

import type { Book, Card, Dated, Span, Spot } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { chart, whereabouts } from './map.ts';
import { isIn } from './names.ts';
import { paragraphs } from './panel.ts';
import { linker } from './prose.ts';
import { sketched } from './sketch.ts';
import { spot } from './story.ts';
import { dateText } from './timeline.ts';

type Era = { title: string; start: number; end: number };

type Parts = {
    cards: Card[];
    /** where the places are */
    spots: Spot[];
    books: Book[];
    /** every entry shown on the timeline, in order */
    entries: () => Dated[];
    eras: () => Era[];
    read: (span: Span) => void;
    /** turn to another page, so that Back returns to this one; whether it's a card's, from them
     * all */
    go: (turn: () => void, inward: boolean) => void;
    /** go Back, if that's to them all */
    out: () => boolean;
    /** go to an entry on the timeline */
    visit: (e: Dated) => void;
};

export type Lore = {
    node: HTMLElement;
    /** lay it out afresh, as the entries stand now */
    fill: () => void;
    /** back from a card's own page to them all */
    back: () => void;
    /** open a card's page, so that Back returns here */
    open: (c: Card) => void;
    /** the card whose page is open */
    card: () => string | undefined;
    /** turn to a card's page, or to them all */
    show: (id: string | undefined) => void;
    /** how far down it's scrolled */
    top: () => number;
    scroll: (top: number) => void;
};

type Kind = 'all' | 'people' | 'places';
type Order = 'story' | 'name';

const still = matchMedia('(prefers-reduced-motion: reduce)');

/** how many others a card's page names alongside it */
const company = 6;

/** a title as it's looked up, with no 'The' before it */
const byName = (c: Card): string => c.title.replace(/^The /, '');

const count = (n: number): string => `${n} event${n === 1 ? '' : 's'}`;

/** a few words to pick one of, side by side */
const choice = <T extends string>(
    label: string,
    options: [T, string][],
    value: T,
    pick: (id: T) => void,
): HTMLElement => {
    const all = options.map(([id, text]) => {
        const b = button(
            text,
            () => {
                for (const x of all)
                    x.setAttribute('aria-pressed', String(x === b));
                pick(id);
            },
            'st-lore-choice',
        );
        b.setAttribute('aria-pressed', String(id === value));
        return b;
    });
    const node = el('div', 'st-lore-choices', ...all);
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', label);
    return node;
};

export const lore = ({
    cards,
    spots,
    books,
    entries,
    eras,
    read,
    go,
    out,
    visit,
}: Parts): Lore => {
    const links = linker(books, read);
    let kind: Kind = 'all';
    let order: Order = 'story';
    /** the card whose page is open, and how far down they all were left */
    let shown: Card | undefined;
    let left = 0;
    let all: Dated[] = [];

    const sought = el('input', 'st-lore-input');
    sought.placeholder = 'Search people and places';
    sought.autocomplete = 'off';
    sought.spellcheck = false;
    sought.setAttribute('aria-label', 'Search people and places');
    const found = el('div', 'st-lore-found');
    const index = el(
        'div',
        'st-lore-index',
        el(
            'header',
            'st-lore-head',
            sought,
            el(
                'div',
                'st-lore-tools',
                choice<Kind>(
                    'Show',
                    [
                        ['all', 'All'],
                        ['people', 'People'],
                        ['places', 'Places'],
                    ],
                    kind,
                    (k) => {
                        kind = k;
                        list();
                    },
                ),
                choice<Order>(
                    'Order',
                    [
                        ['story', 'In story order'],
                        ['name', 'A to Z'],
                    ],
                    order,
                    (o) => {
                        order = o;
                        list();
                    },
                ),
            ),
        ),
        found,
    );
    const page = el('article', 'st-lore-page');
    page.hidden = true;
    const node = el('div', 'st-lore', el('div', 'st-lore-sheet', index, page));
    const scroller = node.firstElementChild!;
    node.hidden = true;

    const eventsOf = (c: Card): Dated[] => all.filter((e) => isIn(c, e));

    /** the whole story as a line, with a notch at each of some entries. Evenly spread, or the
     * longest ages would squeeze the rest together */
    const line = (of: Dated[]): HTMLElement => {
        const at = new Map(all.map((e, i) => [e.id, i]));
        const notches = of.map((e) => {
            const n = el('i', e.rank === 0 ? 'st-lore-key' : '');
            n.style.left = `${((at.get(e.id) ?? 0) / Math.max(all.length - 1, 1)) * 100}%`;
            return n;
        });
        const node = el('span', 'st-lore-line', ...notches);
        node.setAttribute('aria-hidden', 'true');
        return node;
    };

    const tile = (c: Card): HTMLElement => {
        const of = eventsOf(c);
        const b = button('', () => open(c), 'st-lore-tile');
        b.append(
            el('span', 'st-lore-name', c.title),
            c.is ? el('span', 'st-lore-is', c.is) : '',
            of.length ? el('span', 'st-lore-count', count(of.length)) : '',
            line(of),
        );
        return b;
    };

    const matches = (): Card[] => {
        const typed = sought.value.trim().toLowerCase();
        return cards.filter(
            (c) =>
                (kind === 'all' || !!c.place === (kind === 'places')) &&
                [c.title, c.is, ...c.names, ...(c.tagged ?? [])].some((t) =>
                    t.toLowerCase().includes(typed),
                ),
        );
    };

    const group = (title: string, of: Card[]): HTMLElement =>
        el(
            'section',
            'st-lore-group',
            title ? el('h3', 'st-panel-label', title) : '',
            el('div', 'st-lore-tiles', ...of.map(tile)),
        );

    const list = (): void => {
        const some = matches();
        if (!some.length) {
            found.replaceChildren(
                el('p', 'st-lore-none', 'No person or place by that name.'),
            );
            return;
        }
        if (order === 'name') {
            some.sort((a, b) => byName(a).localeCompare(byName(b)));
            found.replaceChildren(group('', some));
            return;
        }
        // each under the era it first comes up in
        const first = new Map(
            some.map((c) => {
                const e = eventsOf(c)[0];
                return [c, e ? spot(e) : Infinity];
            }),
        );
        some.sort((a, b) => first.get(a)! - first.get(b)!);
        const ages = eras();
        const groups = new Map<string, Card[]>();
        for (const c of some) {
            const at = first.get(c)!;
            const age =
                at === Infinity
                    ? 'Others'
                    : (ages.filter((r) => r.start <= at).at(-1)?.title ??
                      ages[0]?.title ??
                      '');
            groups.set(age, [...(groups.get(age) ?? []), c]);
        }
        found.replaceChildren(
            ...[...groups].map(([title, of]) => group(title, of)),
        );
    };

    /** the others in most of the same entries */
    const alongside = (c: Card, of: Dated[]): Card[] =>
        cards
            .filter((o) => o !== c)
            .map((o) => ({
                o,
                n: of.filter((e) => isIn(o, e)).length,
            }))
            .filter(({ n }) => n)
            .sort((a, b) => b.n - a.n)
            .slice(0, company)
            .map(({ o }) => o);

    const tell = (c: Card): void => {
        const of = eventsOf(c);
        const others = alongside(c, of);
        const rows = el('ol', 'st-lore-steps');
        /** each event's row, to point out from the map */
        const steps = new Map<string, HTMLElement>();
        const map = chart({
            spots,
            of: whereabouts(c, of),
            home: c.place ? c.id : undefined,
            cardOf: (id) => cards.find((x) => x.id === id),
            open,
            light: (some) => {
                rows.classList.toggle('st-some', !!some);
                for (const [id, row] of steps)
                    row.classList.toggle('st-lit', !!some?.includes(id));
            },
            press: (some) =>
                steps.get(some[0] ?? '')?.scrollIntoView({
                    block: 'center',
                    behavior: still.matches ? 'auto' : 'smooth',
                }),
        });
        for (const e of of) {
            const b = button('', () => visit(e), 'st-lore-step');
            b.append(
                el('span', 'st-lore-when', dateText(e)),
                el('span', 'st-lore-what', e.title),
            );
            b.title = 'See it on the timeline';
            if (map && !c.place) {
                const on = (): void => map.light(e.id);
                const off = (): void => map.light(undefined);
                b.addEventListener('pointerenter', on);
                b.addEventListener('focus', on);
                b.addEventListener('pointerleave', off);
                b.addEventListener('blur', off);
            }
            steps.set(e.id, b);
            rows.append(el('li', '', b));
        }
        page.replaceChildren(
            button(
                'All people and places',
                back,
                'st-reader-step st-reader-back',
            ),
            el(
                'div',
                'st-lore-spread',
                el(
                    'div',
                    'st-lore-about',
                    el(
                        'p',
                        'st-panel-label',
                        c.sketch?.kind ?? (c.place ? 'Place' : 'Person'),
                    ),
                    el('h2', 'st-lore-feature', c.title),
                    c.is ? el('p', 'st-lore-tag', c.is) : '',
                    ...(c.about
                        ? paragraphs(c.about, 'st-lore-text', links)
                        : []),
                    ...sketched(c, links, (id) => {
                        const o = cards.find((x) => x.id === id);
                        return o && (() => open(o));
                    }),
                    others.length
                        ? el(
                              'section',
                              'st-lore-with',
                              el('h3', 'st-panel-label', 'Often alongside'),
                              el(
                                  'ul',
                                  'st-lore-others',
                                  ...others.map((o) => {
                                      const b = button(
                                          o.title,
                                          () => open(o),
                                          'st-lore-other',
                                      );
                                      b.title = o.is;
                                      return el('li', '', b);
                                  }),
                              ),
                          )
                        : '',
                    map?.node ?? '',
                ),
                of.length
                    ? el(
                          'section',
                          'st-lore-events',
                          el('h3', 'st-panel-label', count(of.length)),
                          line(of),
                          rows,
                      )
                    : '',
            ),
        );
    };

    /** swap them all for one's own page, or back */
    const turn = (): void => {
        index.hidden = !!shown;
        page.hidden = !shown;
        if (shown) tell(shown);
        scroller.scrollTop = shown ? 0 : left;
        if (!still.matches)
            (shown ? page : index).animate(
                [
                    { opacity: 0, transform: 'translateY(8px)' },
                    { opacity: 1, transform: 'none' },
                ],
                { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            );
    };
    const open = (c: Card): void => {
        if (c === shown) return;
        if (!shown) left = scroller.scrollTop;
        go(() => {
            shown = c;
            turn();
        }, !shown);
    };
    const back = (): void => {
        if (!shown || out()) return;
        go(() => {
            shown = undefined;
            turn();
        }, false);
    };

    sought.addEventListener('input', list);
    sought.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (!sought.value) return sought.blur();
            sought.value = '';
            return list();
        }
        if (e.key !== 'Enter' || !sought.value.trim()) return;
        // the first one in sight
        found.querySelector<HTMLElement>('.st-lore-tile')?.click();
    });

    return {
        node,
        fill: () => {
            all = entries();
            list();
            if (shown) tell(shown);
        },
        back,
        open,
        card: () => shown?.id,
        show: (id) => {
            shown = cards.find((c) => c.id === id);
            turn();
        },
        top: () => scroller.scrollTop,
        scroll: (top) => {
            scroller.scrollTop = top;
        },
    };
};
