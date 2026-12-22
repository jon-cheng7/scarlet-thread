// The dock: the toolbar on a phone, along the bottom in the thumb's reach. Its tabs go to the
// timeline, the books and the Bank; threads and options rise from it as sheets

import { offered, threaded, type Parts } from './bar.ts';
import { steps } from './sieve.ts';
import { button, el } from './dom.ts';
import { flip, mode, turned } from './mode.ts';

type Docked = Pick<
    Parts,
    | 'timelines'
    | 'pair'
    | 'lenses'
    | 'questions'
    | 'answers'
    | 'pickAnswer'
    | 'threads'
    | 'sifting'
    | 'unthread'
    | 'guided'
    | 'reading'
    | 'find'
> & {
    /** go to a view */
    go: (view: string) => void;
    /** put a timeline in, or take it out */
    pickTimeline: (id: string) => void;
};

const svg = (d: string[]): SVGSVGElement => {
    const ns = 'http://www.w3.org/2000/svg';
    const node = document.createElementNS(ns, 'svg');
    node.setAttribute('viewBox', '0 0 24 24');
    node.setAttribute('width', '24');
    node.setAttribute('height', '24');
    node.setAttribute('aria-hidden', 'true');
    for (const p of d) {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', p);
        node.append(path);
    }
    return node;
};

const icons = {
    timeline: [
        'M7 3V21',
        'M7 6.5h0.01M7 12h0.01M7 17.5h0.01',
        'M11 6.5H20M11 12H18M11 17.5H19',
    ],
    threads: ['M3 12Q7 4 12 12T21 12', 'M3 12h0.01M12 12h0.01M21 12h0.01'],
    books: [
        'M12 6.5C9.5 5 6 5 3 6V18.5C6 17.5 9.5 17.5 12 19',
        'M12 6.5C14.5 5 18 5 21 6V18.5C18 17.5 14.5 17.5 12 19',
        'M12 6.5V19',
    ],
    knowledge: [
        'M8 4.5H18.5A2 2 0 0 1 20.5 6.5V14.5',
        'M5.5 8.5H14.5A2 2 0 0 1 16.5 10.5V17.5A2 2 0 0 1 14.5 19.5H5.5A2 2 0 0 1 3.5 17.5V10.5A2 2 0 0 1 5.5 8.5Z',
        'M7 12.5H13M7 15.5H11',
    ],
    options: ['M4 7H20M4 12H20M4 17H20', 'M9 5V9M15 10V14M7 15V19'],
    find: ['M10.5 4.5A6 6 0 1 1 10.5 16.5A6 6 0 1 1 10.5 4.5Z', 'M15 15L20 20'],
};

/** a row to tap in a sheet, its bead lit when it's chosen */
const choice = (
    title: string,
    on: boolean,
    role: 'checkbox' | 'radio' | 'switch',
    act: () => void,
    off = false,
): HTMLButtonElement => {
    const row = button('', act, 'st-sheet-row');
    row.disabled = off;
    row.append(el('span', 'st-menu-bead'), title);
    row.setAttribute('role', role);
    row.setAttribute('aria-checked', String(on));
    return row;
};

/** a titled group of rows */
const part = (title: string, ...rows: HTMLElement[]): HTMLElement =>
    el('div', 'st-sheet-part', el('span', 'st-pick-label', title), ...rows);

export const dock = (
    d: Docked,
): { node: HTMLElement; tell: (view: string) => void } => {
    let view = 'timeline';

    // the sheet the dock raises, over a scrim that puts it away
    const heading = el('h2', 'st-sheet-title');
    const body = el('div', 'st-sheet-body');
    const close = button('×', () => shut(), 'st-sheet-close');
    close.setAttribute('aria-label', 'Close');
    const sheet = el(
        'section',
        'st-sheet',
        el('div', 'st-sheet-head', heading, close),
        body,
    );
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    const scrim = el('div', 'st-scrim');
    scrim.addEventListener('click', () => shut());
    /** what the sheet out shows, drawn afresh after each choice */
    let showing: (() => void) | undefined;

    const raise = (title: string, fill: () => void): void => {
        heading.textContent = title;
        showing = fill;
        fill();
        sheet.classList.add('st-shown');
        scrim.classList.add('st-shown');
        close.focus({ preventScroll: true });
    };
    const shut = (): void => {
        showing = undefined;
        sheet.classList.remove('st-shown');
        scrim.classList.remove('st-shown');
    };
    window.addEventListener(
        'keydown',
        (e) => {
            if (e.key !== 'Escape' || !showing) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            shut();
        },
        true,
    );

    const stories = (): void => {
        const all = d.threads();
        body.replaceChildren(
            ...all.map((t) => {
                const row = button(
                    '',
                    () => {
                        shut();
                        t.begin();
                    },
                    'st-sheet-story',
                );
                row.append(
                    el('span', 'st-story-title', t.title),
                    el('span', 'st-story-about', t.about),
                    el('span', 'st-story-stops', `${t.stops} stops`),
                );
                if (t.on) row.setAttribute('aria-current', 'true');
                return row;
            }),
            all.some((t) => t.on)
                ? button(
                      'Stop following',
                      () => {
                          shut();
                          d.unthread();
                      },
                      'st-panel-more st-story-stop',
                  )
                : '',
        );
    };

    const options = (): void => {
        const redraw = (): void => showing?.();
        const { pair } = d;
        const lens = d.lenses[view];
        const onTimeline = view === 'timeline';
        body.replaceChildren(
            ...(onTimeline
                ? [
                      part(
                          'Timeline view',
                          choice('Guided tour', d.guided.on(), 'switch', () => {
                              d.guided.flip();
                              redraw();
                          }),
                      ),
                      part(
                          'Timelines, up to two',
                          ...d.timelines.map((t) =>
                              choice(
                                  t.title,
                                  t.id === pair.first || t.id === pair.second,
                                  'checkbox',
                                  () => {
                                      d.pickTimeline(t.id);
                                      redraw();
                                  },
                              ),
                          ),
                      ),
                  ]
                : []),
            // the list isn't filtered
            ...(onTimeline && pair.first && d.guided.on()
                ? [
                      part(
                          'Events',
                          ...steps.map((s) =>
                              choice(
                                  s.word,
                                  s.depth === d.sifting.value(),
                                  'radio',
                                  () => {
                                      if (s.depth !== d.sifting.value())
                                          d.sifting.pick(s.depth);
                                      redraw();
                                  },
                              ),
                          ),
                      ),
                  ]
                : []),
            ...(lens && offered(lens)
                ? [
                      part(
                          'Lens',
                          ...[{ id: '', title: 'None' }, ...lens.options].map(
                              (o) =>
                                  choice(
                                      o.title,
                                      o.id === lens.value(),
                                      'radio',
                                      () => {
                                          if (o.id !== lens.value())
                                              lens.pick(o.id);
                                          redraw();
                                      },
                                      !!o.id && !(lens.usable?.(o.id) ?? true),
                                  ),
                          ),
                      ),
                  ]
                : []),
            ...(onTimeline && d.reading.shown()
                ? [
                      part(
                          'Read the promises as',
                          ...d.reading.options.map((o) =>
                              choice(
                                  o.title,
                                  o.id === d.reading.value(),
                                  'radio',
                                  () => {
                                      if (o.id !== d.reading.value())
                                          d.reading.pick(o.id);
                                      redraw();
                                  },
                              ),
                          ),
                      ),
                  ]
                : []),
            ...(onTimeline
                ? d.questions.map((q) =>
                      part(
                          q.title,
                          ...q.answers.map((a) =>
                              choice(
                                  a.title,
                                  a.id === d.answers[q.id],
                                  'radio',
                                  () => {
                                      d.pickAnswer(q.id, a.id);
                                      redraw();
                                  },
                              ),
                          ),
                      ),
                  )
                : []),
            part(
                'Appearance',
                choice('Dark mode', mode() === 'dark', 'switch', () => {
                    flip(innerWidth / 2, innerHeight);
                }),
            ),
        );
    };
    window.addEventListener(turned, () => {
        if (showing === options) options();
    });

    const tab = (
        id: keyof typeof icons,
        title: string,
        act: () => void,
    ): HTMLButtonElement => {
        const b = button('', act, 'st-dock-tab');
        b.append(svg(icons[id]), el('span', 'st-dock-name', title));
        return b;
    };
    const go = (id: string): void => {
        shut();
        if (id !== view) d.go(id);
    };
    const places = {
        timeline: tab('timeline', 'Timeline', () => go('timeline')),
        books: tab('books', 'Bible', () => go('books')),
        knowledge: tab('knowledge', 'Bank', () => go('knowledge')),
    };
    const threads = tab('threads', 'Threads', () => {
        if (showing === stories) return shut();
        // the books light one where they are
        if (view !== 'books') go('timeline');
        raise('Follow a story', stories);
    });
    const seek = tab('find', 'Search', () => {
        shut();
        d.find();
    });
    const more = tab('options', 'Options', () => {
        if (showing === options) return shut();
        raise('Options', options);
    });
    /** the threads' tab, only while there's one to take up */
    const offer = (): void => {
        const all = d.threads();
        threads.hidden = !all.length;
        threads.classList.toggle(
            'st-on',
            all.some((t) => t.on),
        );
    };
    window.addEventListener(threaded, offer);

    const tell = (id: string): void => {
        view = id;
        for (const [k, b] of Object.entries(places))
            if (k === id) b.setAttribute('aria-current', 'page');
            else b.removeAttribute('aria-current');
        offer();
        if (showing === options) options();
    };

    const node = el(
        'nav',
        'st-dock',
        places.timeline,
        threads,
        places.books,
        places.knowledge,
        seek,
        more,
        scrim,
        sheet,
    );
    node.setAttribute('aria-label', 'Scarlet Thread');
    return { node, tell };
};
