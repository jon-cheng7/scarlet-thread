// The toolbar: a sentence saying what's on screen, its changeable words to turn or open. The first
// word picks the view, and the rest follow from it. The dating questions wait behind a small dial,
// and with two timelines, how they share the line

import type { Choice, Question } from '../shared/data.ts';
import { dock } from './dock.ts';
import { button, el, time } from './dom.ts';
import { flip, mode, turned } from './mode.ts';
import { wheel, type Option } from './wheel.ts';

/** how two timelines share the line: one on each side of it, or both on both */
export type Way = 'split' | 'together';

/** the timelines chosen: the second '' for none */
export type Pair = { first: string; second: string; way: Way };

type Lensed = {
    options: Option[];
    value: () => string;
    pick: (id: string) => void;
    /** whether a lens has anything to show on the timelines chosen; all do if not given */
    usable?: (id: string) => boolean;
};

/** a story thread, and how to set off along it */
type Threaded = {
    title: string;
    about: string;
    stops: number;
    /** being followed now */
    on: boolean;
    begin: () => void;
};

/** told when a story thread is taken up or let go */
export const threaded = 'st-threaded';

export type Parts = {
    views: Option[];
    view: string;
    pickView: (id: string) => void;
    timelines: Option[];
    pair: Pair;
    pickPair: (pair: Pair) => void;
    /** each view's lenses, by view id */
    lenses: Record<string, Lensed>;
    /** the ways the timelines' lenses read their promises, and whether the chosen one reads
     * them more than one way */
    reading: {
        options: Option[];
        shown: () => boolean;
        value: () => string;
        pick: (id: string) => void;
    };
    questions: Question[];
    answers: Choice;
    pickAnswer: (question: string, id: string) => void;
    /** the story threads to choose from, as they stand now */
    threads: () => Threaded[];
    /** stop following one */
    unthread: () => void;
    /** open the Bible, or close it */
    bible: () => void;
    /** where it opens, in either view */
    bibles: HTMLElement[];
    /** whether a phone's timeline is the guide or the list, and the switch between them */
    guided: { on: () => boolean; flip: () => void };
};

/** the two strands, upper and lower, apart and braided: the same curves, so one eases into the
 * other */
const strands: Record<Way, [string, string]> = {
    split: [
        'M2 6C12 6 18 6 28 6C38 6 44 6 54 6',
        'M2 22C12 22 18 22 28 22C38 22 44 22 54 22',
    ],
    together: [
        'M2 8C12 8 18 20 28 20C38 20 44 8 54 8',
        'M2 20C12 20 18 8 28 8C38 8 44 20 54 20',
    ],
};

const ways: Record<Way, string> = { split: 'Split', together: 'Together' };

/** nodes rising into place, each after the last */
const rise = (nodes: HTMLElement[]): void =>
    nodes.forEach((x, i) =>
        x.animate(
            [
                {
                    opacity: 0,
                    transform: still.matches ? 'none' : 'translateY(8px)',
                },
                { opacity: 1, transform: 'none' },
            ],
            {
                duration: time(token('--st-calm')),
                delay: i * 25,
                easing: token('--st-ease-out'),
                fill: 'backwards',
            },
        ),
    );

const shape = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    given: Record<string, string | number>,
): SVGElementTagNameMap[K] => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(given)) node.setAttribute(k, String(v));
    return node;
};

const drawing = (w: number, h: number): SVGSVGElement =>
    shape('svg', {
        viewBox: `0 0 ${w} ${h}`,
        width: w,
        height: h,
        'aria-hidden': 'true',
    });

const token = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const still = matchMedia('(prefers-reduced-motion: reduce)');

const word = (text: string): HTMLElement => el('span', 'st-bar-word', text);

/** the switch between two timelines apart and together, drawn as two strands */
const strand = (way: Way, onPick: (way: Way) => void): HTMLButtonElement => {
    const svg = drawing(56, 28);
    const paths = [
        shape('path', { class: 'st-strand-first' }),
        shape('path', { class: 'st-strand-second' }),
    ];
    svg.append(...paths);
    const name = el('span', 'st-strand-name');
    const node = button(
        '',
        () => {
            way = way === 'split' ? 'together' : 'split';
            draw();
            onPick(way);
        },
        'st-strand',
    );
    node.append(svg, name);
    const draw = (): void => {
        paths.forEach((p, i) => {
            const d = strands[way][i]!;
            p.setAttribute('d', d);
            // the one that eases
            p.style.setProperty('d', `path("${d}")`);
        });
        name.textContent = ways[way];
        node.title =
            way === 'split'
                ? 'One above the line, one below'
                : 'Both together along the line';
    };
    draw();
    return node;
};

/** a tray let down from a button: a press anywhere else puts it away, and so does Escape */
const drop = (
    from: HTMLElement,
    tray: HTMLElement,
): { toggle: () => void; shut: () => void } => {
    let out = false;
    tray.hidden = true;
    from.setAttribute('aria-expanded', 'false');
    const open = (on: boolean): void => {
        if (on === out) return;
        out = on;
        tray.hidden = false;
        from.setAttribute('aria-expanded', String(on));
        const away = {
            opacity: 0,
            transform: still.matches ? 'none' : 'scale(0.96)',
        };
        const here = { opacity: 1, transform: 'none' };
        const length = time(token('--st-calm'));
        const anim = tray.animate(on ? [away, here] : [here, away], {
            duration: on ? length : (length * 2) / 3,
            easing: token(on ? '--st-ease-out' : '--st-ease-in'),
        });
        void anim.finished.then(() => {
            if (!out) tray.hidden = true;
        });
    };
    window.addEventListener(
        'pointerdown',
        (e) => {
            const t = e.target;
            if (t instanceof Node && !tray.contains(t) && !from.contains(t))
                open(false);
        },
        true,
    );
    // before anything else hears it
    window.addEventListener(
        'keydown',
        (e) => {
            if (e.key !== 'Escape' || !out) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            open(false);
            from.focus({ preventScroll: true });
        },
        true,
    );
    return { toggle: () => open(!out), shut: () => open(false) };
};

type Listed = {
    names: HTMLButtonElement;
    menu: HTMLElement;
    shut: () => void;
    /** what the sentence says, which of the menu are chosen, and which can't be */
    tell: (said: (Node | string)[], on: string[], off?: string[]) => void;
};

/** words in the sentence that open a menu to choose from */
const listed = (
    heading: string,
    options: Option[],
    role: 'checkbox' | 'radio',
    pick: (id: string) => void,
): Listed => {
    const said = el('span', 'st-names-said');
    const caret = drawing(12, 12);
    caret.append(shape('path', { d: 'M2.5 4.5L6 8L9.5 4.5' }));
    const names = button(
        '',
        () => {
            const bar = menu.parentElement!;
            const left =
                names.getBoundingClientRect().left -
                bar.getBoundingClientRect().left;
            pop.toggle();
            const most = bar.clientWidth - menu.offsetWidth - 12;
            menu.style.left = `${Math.max(12, Math.min(left, most))}px`;
        },
        'st-names',
    );
    names.append(said, caret);
    names.title = heading;

    const rows = options.map((o) => {
        const row = button('', () => pick(o.id), 'st-menu-row');
        row.append(el('span', 'st-menu-bead'), o.title);
        row.setAttribute('role', role);
        return row;
    });
    const menu = el(
        'div',
        'st-tray st-menu',
        el('span', 'st-pick-label', heading),
        ...rows,
    );
    menu.setAttribute('role', role === 'radio' ? 'radiogroup' : 'group');
    menu.setAttribute('aria-label', heading);
    const pop = drop(names, menu);

    return {
        names,
        menu,
        shut: pop.shut,
        tell: (words, on, off = []) => {
            said.replaceChildren(...words);
            options.forEach((o, i) => {
                rows[i]!.setAttribute(
                    'aria-checked',
                    String(on.includes(o.id)),
                );
                rows[i]!.disabled = off.includes(o.id);
            });
        },
    };
};

/** the timelines, up to two */
const naming = (
    { timelines, pair, pickPair }: Parts,
    share: () => void,
): Listed & { pick: (id: string) => void } => {
    /** put one in, or take it out: a third takes the second's place, and the last one stays */
    const pick = (id: string): void => {
        if (id === pair.second) pair.second = '';
        else if (id !== pair.first) pair.second = id;
        else if (pair.second) {
            pair.first = pair.second;
            pair.second = '';
        } else return;
        tell();
        share();
        pickPair({ ...pair });
    };
    const list = listed('Choose up to two', timelines, 'checkbox', pick);
    const tell = (): void => {
        const on = [pair.first, pair.second].filter(Boolean);
        list.tell(
            on.flatMap((id, i) => [
                ...(i ? [el('span', 'st-names-and', 'and')] : []),
                timelines.find((t) => t.id === id)?.title ?? '',
            ]),
            on,
        );
    };
    tell();
    return { ...list, pick };
};

/** a view's lens, or none */
const lensing = ({
    options,
    value,
    pick,
    usable = () => true,
}: Lensed): Listed & { say: () => void } => {
    const list = listed(
        'Choose a lens',
        [{ id: '', title: 'None' }, ...options],
        'radio',
        (id) => {
            list.shut();
            if (id === value()) return;
            pick(id);
            tell();
        },
    );
    const tell = (): void => {
        const on = options.find((o) => o.id === value());
        list.tell(
            [on ? `the ${on.title}` : 'no'],
            [on?.id ?? ''],
            options.filter((o) => !usable(o.id)).map((o) => o.id),
        );
    };
    tell();
    return { ...list, say: tell };
};

/** how the timeline's lens reads its promises, for a lens that reads them more than one way */
const reading = ({ reading: r }: Parts): Listed & { say: () => void } => {
    const all = r.options;
    const list = listed('Read the promises as', all, 'radio', (id) => {
        list.shut();
        if (id === r.value()) return;
        r.pick(id);
        say();
    });
    const say = (): void => {
        const on = all.find((o) => o.id === r.value());
        list.tell([on?.title ?? ''], [on?.id ?? '']);
    };
    say();
    return { ...list, say };
};
/** the dating questions: a small dial, a ring to each with a bead at its answer, that opens
 * their wheels. With two timelines it opens how they share the line too, which share() keeps up */
const dating = ({
    questions,
    answers,
    pickAnswer,
    pair,
    pickPair,
}: Parts): {
    dial: HTMLButtonElement;
    tray: HTMLElement;
    share: () => void;
} => {
    const svg = drawing(32, 32);
    const beads = questions.map((_, i) => {
        const r = 14 - i * 4.5;
        const g = shape('g', { class: 'st-dial-ring' });
        g.append(
            shape('circle', { cx: 16, cy: 16, r }),
            shape('circle', {
                cx: 16,
                cy: 16 - r,
                r: 2,
                class: 'st-dial-bead',
            }),
        );
        svg.append(g);
        return g;
    });
    const set = (): void =>
        questions.forEach((q, i) => {
            const k = q.answers.findIndex((a) => a.id === answers[q.id]);
            beads[i]!.style.transform =
                `rotate(${(Math.max(k, 0) * 360) / q.answers.length}deg)`;
        });
    set();

    const sharing = el(
        'div',
        'st-tray-part',
        el('span', 'st-pick-label', 'Layout'),
        strand(pair.way, (way) => {
            pair.way = way;
            pickPair({ ...pair });
        }),
    );
    const tray = el(
        'div',
        'st-tray',
        ...questions.map((q) =>
            el(
                'div',
                'st-tray-part',
                el('span', 'st-pick-label', q.title),
                wheel(q.title, q.answers, answers[q.id] ?? '', (id) => {
                    pickAnswer(q.id, id);
                    set();
                }).node,
            ),
        ),
        sharing,
    );
    tray.setAttribute('role', 'group');
    tray.setAttribute('aria-label', 'Dating');

    const dial = button('', () => pop.toggle(), 'st-dial');
    const pop = drop(dial, tray);
    const name = el('span', '');
    dial.append(svg, name);
    const share = (): void => {
        sharing.hidden = !pair.second;
        name.textContent = pair.second ? 'Dating and layout' : 'Dating';
    };
    share();
    dial.title = questions.map((q) => q.title).join(', ');
    return { dial, tray, share };
};

/** the switch between light and dark: a sun that a bite turns into a moon */
const lamp = (): HTMLButtonElement => {
    const svg = drawing(20, 20);
    const bite = shape('mask', { id: 'st-bite' });
    bite.append(
        shape('rect', { width: 20, height: 20, fill: '#fff' }),
        shape('circle', { class: 'st-lamp-bite', cx: 13.5, cy: 6.5, r: 5.5 }),
    );
    const body = shape('g', { mask: 'url(#st-bite)' });
    body.append(
        shape('circle', { class: 'st-lamp-body', cx: 10, cy: 10, r: 4 }),
    );
    const rays = shape('g', { class: 'st-lamp-rays' });
    for (let i = 0; i < 8; i++)
        rays.append(
            shape('path', {
                d: 'M10 1.5V3.5',
                transform: `rotate(${i * 45} 10 10)`,
            }),
        );
    svg.append(bite, body, rays);
    const node = button(
        '',
        () => {
            const b = svg.getBoundingClientRect();
            flip(b.left + b.width / 2, b.top + b.height / 2);
        },
        'st-lamp',
    );
    node.append(svg);
    node.setAttribute('role', 'switch');
    node.setAttribute('aria-label', 'Dark mode');
    const tell = (): void => {
        const dark = mode() === 'dark';
        node.setAttribute('aria-checked', String(dark));
        node.title = dark ? 'Switch to light' : 'Switch to dark';
    };
    window.addEventListener(turned, tell);
    tell();
    return node;
};

/** a thread stitched through so many knots, over and under by turns, in a box this size */
const stitched = (knots: number, w: number, h: number): SVGSVGElement => {
    const svg = drawing(w, h);
    const inset = 4;
    const gap = (w - 2 * inset) / (knots - 1);
    const x = (i: number): number => inset + i * gap;
    const mid = h / 2;
    let d = `M${x(0)} ${mid}`;
    for (let i = 1; i < knots; i++)
        d += `Q${x(i) - gap / 2} ${i % 2 ? 0 : h} ${x(i)} ${mid}`;
    svg.append(
        shape('path', { class: 'st-stitch', d }),
        ...Array.from({ length: knots }, (_, i) =>
            shape('circle', { class: 'st-knot', cx: x(i), cy: mid, r: 2.5 }),
        ),
    );
    return svg;
};

/** the story threads: a stitch that opens the list of them, each ready to set off along. While
 * one's followed it takes that one's name */
const stories = ({
    threads,
    unthread,
}: Parts): {
    needle: HTMLButtonElement;
    list: HTMLElement;
    shut: () => void;
} => {
    const list = el('div', 'st-tray st-stories');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Story threads');
    const name = el('span', 'st-needle-name');
    const needle = button(
        '',
        () => {
            fill();
            pop.toggle();
        },
        'st-dial st-needle',
    );
    needle.append(stitched(3, 32, 24), name);
    const pop = drop(needle, list);

    const fill = (): void => {
        const all = threads();
        list.replaceChildren(
            el('span', 'st-pick-label', 'Follow a story'),
            ...all.map((t) => {
                const row = button(
                    '',
                    () => {
                        pop.shut();
                        t.begin();
                    },
                    'st-story',
                );
                row.append(
                    // a long one shows only as many knots as there's room for
                    stitched(Math.min(t.stops, 12), 72, 24),
                    el(
                        'span',
                        'st-story-words',
                        el('span', 'st-story-title', t.title),
                        el('span', 'st-story-about', t.about),
                        el('span', 'st-story-stops', `${t.stops} stops`),
                    ),
                );
                if (t.on) row.setAttribute('aria-current', 'true');
                return row;
            }),
            all.some((t) => t.on)
                ? button(
                      'Stop following',
                      () => {
                          pop.shut();
                          unthread();
                      },
                      'st-panel-more st-story-stop',
                  )
                : '',
        );
    };
    const tell = (): void => {
        const on = threads().find((t) => t.on);
        needle.classList.toggle('st-on', !!on);
        name.textContent = on?.title ?? 'Threads';
        needle.title = on ? `Following ${on.title}` : 'Follow a story thread';
    };
    window.addEventListener(threaded, tell);
    tell();
    return { needle, list, shut: pop.shut };
};

/** the bank: a pair of cards, which opens its page or goes back to the timeline */
const lore = (go: () => void): HTMLButtonElement => {
    const svg = drawing(24, 24);
    svg.append(
        shape('path', { d: 'M8 4.5H18.5A2 2 0 0 1 20.5 6.5V14.5' }),
        shape('path', {
            d: 'M5.5 8.5H14.5A2 2 0 0 1 16.5 10.5V17.5A2 2 0 0 1 14.5 19.5H5.5A2 2 0 0 1 3.5 17.5V10.5A2 2 0 0 1 5.5 8.5Z',
        }),
        shape('path', { d: 'M7 12.5H13M7 15.5H11' }),
    );
    const know = button('', go, 'st-dial st-know');
    know.append(svg, 'Bank');
    return know;
};

/** the Bible, lying open: a page turns over on the spine as it's opened, and back as it's closed */
const book = ({ bible, bibles }: Parts): HTMLButtonElement => {
    const svg = drawing(24, 24);
    const right = 'M12 6.5C14.5 5 18 5 21 6V18.5C18 17.5 14.5 17.5 12 19';
    const leaf = shape('path', { class: 'st-bible-leaf', d: right });
    svg.append(
        shape('path', {
            d: 'M12 6.5C9.5 5 6 5 3 6V18.5C6 17.5 9.5 17.5 12 19',
        }),
        shape('path', { d: right }),
        shape('path', { d: 'M12 6.5V19' }),
        leaf,
    );
    const turn = (on: boolean): void => {
        if (still.matches) return;
        for (const a of leaf.getAnimations()) a.cancel();
        const lifted = [
            'none',
            'skewY(-16deg) scaleX(0.6)',
            'scaleX(0.01)',
            'skewY(16deg) scaleX(-0.6)',
            'scaleX(-1)',
        ];
        leaf.animate(
            (on ? lifted : lifted.reverse()).map((transform) => ({
                transform,
                opacity: 1,
            })),
            {
                duration: 1.5 * time(token('--st-slow')),
                easing: token('--st-ease'),
            },
        );
    };
    const node = button('', bible, 'st-bible');
    node.append(svg);
    node.setAttribute('aria-label', 'Bible');
    const tell = (): void => {
        const on = bibles.some(
            (b) => b.classList.contains('st-shown') && b.offsetParent !== null,
        );
        const was = node.getAttribute('aria-pressed');
        if (was && was !== String(on)) turn(on);
        node.setAttribute('aria-pressed', String(on));
        node.title = on ? 'Close the Bible' : 'Open the Bible';
    };
    // it may be closed from elsewhere, or left behind with its view
    const watch = new MutationObserver(tell);
    const seen = new ResizeObserver(tell);
    for (const b of bibles) {
        watch.observe(b, { attributes: true, attributeFilter: ['class'] });
        seen.observe(b);
    }
    tell();
    return node;
};

export const bar = (
    p: Parts,
): {
    node: HTMLElement;
    /** the toolbar on a phone */
    dock: HTMLElement;
    /** go to another view */
    turn: (view: string) => void;
} => {
    const { dial, tray, share } = dating(p);

    // the lenses that can be had follow the timelines chosen
    const named = naming(
        {
            ...p,
            pickPair: (pair) => {
                p.pickPair(pair);
                for (const l of Object.values(lenses)) l.say();
                if (now === 'timeline') words(now);
            },
        },
        share,
    );
    const lenses = Object.fromEntries(
        Object.entries(p.lenses).map(([id, l]) => [
            id,
            lensing({
                ...l,
                // another lens may read its promises another way, or only one
                pick: (x) => {
                    l.pick(x);
                    lay(now, false);
                },
            }),
        ]),
    );
    const reads = reading(p);
    const lists = [named, ...Object.values(lenses), reads];
    let now = p.view;

    const tools = el('div', 'st-bar-tools');
    const know = lore(() =>
        turn(
            know.getAttribute('aria-pressed') === 'true'
                ? 'timeline'
                : 'knowledge',
        ),
    );
    const { needle, list, shut } = stories(p);
    const docked = dock({
        ...p,
        go: (id) => turn(id),
        pickTimeline: named.pick,
    });
    const side = el('div', 'st-bar-side', needle, dial, know, book(p), lamp());

    /** the words that go with a view, each rising in after the last */
    const lay = (view: string, rises: boolean): void => {
        for (const l of lists) l.shut();
        shut();
        const parts = words(view);
        if (rises) rise([...parts, needle, dial]);
    };
    /** the sentence for a view */
    const words = (view: string): HTMLElement[] => {
        now = view;
        const onTimeline = view === 'timeline';
        const ways = onTimeline && p.reading.shown();
        if (ways) reads.say();
        const parts = [
            ...(onTimeline ? [word('of'), named.names] : []),
            ...(view === 'knowledge' ? [word('of people and places')] : []),
            ...(lenses[view]
                ? [word('through'), lenses[view].names, word('lens')]
                : []),
            ...(ways ? [word('in a'), reads.names, word('reading')] : []),
        ];
        tools.replaceChildren(...parts);
        docked.tell(view);
        needle.hidden = dial.hidden = !onTimeline;
        const known = view === 'knowledge';
        know.setAttribute('aria-pressed', String(known));
        know.title = known
            ? 'Back to the timeline'
            : 'Look up a person or place';
        return parts;
    };

    const view = wheel('View', p.views, p.view, (id) => {
        p.pickView(id);
        lay(id, true);
    });
    lay(p.view, false);
    const turn = (id: string): void => {
        view.fill(p.views, id);
        p.pickView(id);
        lay(id, true);
    };

    const node = el(
        'header',
        'st-bar',
        el('div', 'st-bar-line', view.node, tools, side),
        ...lists.map((l) => l.menu),
        list,
        tray,
    );
    return { node, dock: docked.node, turn };
};
