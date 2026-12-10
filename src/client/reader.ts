// The passage reader: a verse reference opened beside the panel, in the Scarlet Thread's place.
// It shows just the verses cited, in the Berean Standard Bible, and opens out to their whole
// chapters on asking. Its bar moves it anywhere on screen, and its corner sizes it. Its search
// looks in the passage open, or the whole Bible

import type {
    Book,
    BookText,
    Heading,
    Meaning,
    Span,
    Word,
} from '../shared/data.ts';
import {
    bookOf,
    chapterOf,
    spanLabel,
    verse,
    verseOf,
} from '../shared/refs.ts';
import { button, el } from './dom.ts';
import { found, wordsIn } from './find.ts';
import { load } from './load.ts';

/** the panel's own ways of coming, going and changing */
export type Motion = {
    slideIn: (box: HTMLElement) => boolean;
    slideOut: (box: HTMLElement) => void;
    fade: (box: HTMLElement) => void;
};

export type Reader = {
    node: HTMLElement;
    /** open a run of verses */
    read: (span: Span) => void;
    /** go, without handing back to the thread, unless it's pinned or was opened for itself */
    shut: () => void;
    /** open it for itself, where it was last or at the start, or close it */
    toggle: () => void;
    open: () => boolean;
    /** a way back to what's open now, if anything is */
    place: () => (() => void) | undefined;
    /** kept open while other entries are picked and let go */
    pinned: () => boolean;
};

/** how long a book may take before a hint says it's coming */
const patience = 400;

/** how long after the last letter the whole Bible is searched, and how many verses show at once */
const rest = 200;
const batch = 100;

/** how small and large it may be sized */
const least = { w: 260, h: 160 };
const most = { w: 640 };

/** what's shown: just the verses cited, their whole chapters, or a chapter stepped to */
type Way = 'verses' | 'chapters' | 'chapter';

/** a line icon, from its path */
const icon = (d: string): string =>
    `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;

const clamp = (n: number, lo: number, hi: number): number =>
    Math.max(lo, Math.min(hi, n));

export const reader = (
    books: Book[],
    motion: Motion,
    /** let go by the reader itself, with × or Escape */
    closed: () => void,
): Reader => {
    const byOrder = new Map(books.map((b) => [b.order, b]));
    const texts = new Map<string, Promise<BookText>>();
    const text = (b: Book): Promise<BookText> => {
        let t = texts.get(b.osis);
        if (!t) {
            t = load<BookText>(`text/${b.osis}.json`);
            // a book that failed is fetched again next time
            t.catch(() => texts.delete(b.osis));
            texts.set(b.osis, t);
        }
        return t;
    };

    const grip = el('div', 'st-reader-grip');
    grip.title = 'Drag to move';
    const corner = el('div', 'st-reader-size');
    corner.title = 'Drag to resize';
    // the reference, and the way to any other book and chapter
    // a second click puts the passage back
    const title = button(
        '',
        () => (choosing && seen ? void show(...seen) : choose()),
        'st-reader-title',
    );
    title.title = 'Choose a book and chapter';
    const named = el('span', 'st-reader-named');
    title.append(named);
    const body = el('div', 'st-reader-body');
    const scroller = el('div', 'st-reader-scroll', body);
    // offered beside any text picked out, to show its Hebrew, Aramaic or Greek
    const lift = button(
        'Word for word',
        () => void original(),
        'st-reader-lift',
    );
    lift.hidden = true;
    // keeps the text picked out while it's pressed
    lift.addEventListener('pointerdown', (e) => e.preventDefault());
    const closer = button('', () => close(), 'st-btn st-panel-close');
    closer.setAttribute('aria-label', 'Close the passage');
    const pin = button(
        '',
        () => {
            pin.setAttribute('aria-pressed', String(!pinned()));
            pin.title = pinned() ? 'Unpin' : 'Pin open';
        },
        'st-btn st-reader-pin',
    );
    pin.setAttribute('aria-pressed', 'false');
    pin.setAttribute('aria-label', 'Pin the passage open');
    pin.title = 'Pin open';
    pin.innerHTML =
        '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2.5h5M6.5 2.5v4l-2 2.5h7l-2-2.5v-4M8 9v4.5"/></svg>';
    const pinned = (): boolean => pin.getAttribute('aria-pressed') === 'true';
    /** a small round button with a line icon */
    const tool = (
        label: string,
        path: string,
        click: () => void,
    ): HTMLButtonElement => {
        const b = button('', click, 'st-btn st-reader-tool');
        b.setAttribute('aria-label', label);
        b.title = label;
        b.innerHTML = icon(path);
        return b;
    };
    const glass = tool(
        'Search',
        'M7 2.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9M10.3 10.3l3.2 3.2',
        () => (seeking() ? endSeek() : seek()),
    );
    glass.setAttribute('aria-pressed', 'false');
    const query = el('input', 'st-seek-input');
    query.placeholder = 'Search';
    query.autocomplete = 'off';
    query.spellcheck = false;
    query.enterKeyHint = 'search';
    query.setAttribute('aria-label', 'Search the Bible');
    const tally = el('span', 'st-seek-tally');
    tally.setAttribute('aria-live', 'polite');
    const prior = tool('Previous', 'M4 10l4-4l4 4', () => hop(-1));
    const next = tool('Next', 'M4 6l4 4l4-4', () => hop(1));
    /** whether the whole Bible is searched, or just the passage open */
    let wide = false;
    const scope = (label: string, all: boolean): HTMLButtonElement =>
        button(
            label,
            () => {
                wide = all;
                // back to the results where they were left
                void look(left);
                query.focus();
            },
            'st-seek-scope',
        );
    const within = scope('This passage', false);
    const across = scope('Whole Bible', true);
    const results = el('div', 'st-seek-results');
    const bar = el(
        'div',
        'st-seek',
        el('div', 'st-seek-line', query, tally, prior, next),
        el('div', 'st-seek-scopes', within, across),
    );
    bar.hidden = true;
    const node = el(
        'aside',
        'st-reader',
        grip,
        el(
            'header',
            'st-reader-head',
            el('h3', 'st-reader-name', title),
            el('div', 'st-reader-tools', glass, pin, closer),
        ),
        bar,
        scroller,
        corner,
        lift,
    );
    node.hidden = true;
    node.tabIndex = -1;
    node.setAttribute('aria-label', 'Passage');

    const open = (): boolean => node.classList.contains('st-shown');
    /** opened for itself, so it's no entry's to take away */
    let free = false;
    /** what had focus before, to hand it back */
    let from: Element | null = null;
    /** the latest ask, so a slow book never lands over a newer one */
    let asked = 0;

    const shut = (): void => {
        if (pinned() || free) return;
        asked++;
        hush();
        motion.slideOut(node);
    };
    const close = (): void => {
        if (!open()) return;
        free = false;
        asked++;
        hush();
        motion.slideOut(node);
        closed();
        if (from instanceof HTMLElement && from.isConnected)
            from.focus({ preventScroll: true });
    };

    // where it's been moved to and how big it's been made, kept for the next passage
    let x = 0;
    let y = 0;
    let w = 0;
    let h = 0;
    const room = (): [number, number] => {
        const stage = node.parentElement;
        return [
            stage?.clientWidth ?? innerWidth,
            stage?.clientHeight ?? innerHeight,
        ];
    };
    /** the highest it goes: into the overview's room while that's hidden */
    const highest = (): number =>
        -(
            parseFloat(getComputedStyle(node).getPropertyValue('--st-rise')) ||
            0
        );
    const place = (left: number, top: number): void => {
        const [sw, sh] = room();
        x = clamp(left, 0, Math.max(0, sw - node.offsetWidth));
        const min = highest();
        y = clamp(top, min, Math.max(min, sh - node.offsetHeight));
        node.style.setProperty('--st-reader-x', `${x}px`);
        node.style.setProperty('--st-reader-y', `${y}px`);
    };
    const size = (width: number, height: number): void => {
        const [sw, sh] = room();
        w = clamp(width, least.w, Math.max(least.w, Math.min(most.w, sw - x)));
        h = clamp(height, least.h, Math.max(least.h, sh - y));
        node.style.setProperty('--st-reader-w', `${w}px`);
        node.style.setProperty('--st-reader-h', `${h}px`);
        node.classList.add('st-sized');
    };
    /** held by its top left from now on, so it moves and grows from there */
    const hold = (): void => {
        if (node.classList.contains('st-placed')) return;
        // where it sits now, read before the class takes it over
        place(node.offsetLeft, node.offsetTop);
        node.classList.add('st-placed');
    };

    /** a handle dragged, told how far from where it was taken */
    const handle = (
        part: HTMLElement,
        taken: () => void,
        moved: (dx: number, dy: number) => void,
    ): void => {
        let start: [number, number] | undefined;
        part.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            part.setPointerCapture(e.pointerId);
            hold();
            taken();
            start = [e.clientX, e.clientY];
            node.classList.add('st-held');
        });
        part.addEventListener('pointermove', (e) => {
            if (start) moved(e.clientX - start[0], e.clientY - start[1]);
        });
        const letGo = (): void => {
            start = undefined;
            node.classList.remove('st-held');
        };
        part.addEventListener('pointerup', letGo);
        part.addEventListener('pointercancel', letGo);
    };
    let at: [number, number] = [0, 0];
    handle(
        grip,
        () => (at = [x, y]),
        (dx, dy) => place(at[0] + dx, at[1] + dy),
    );
    handle(
        corner,
        () => (at = [node.offsetWidth, node.offsetHeight]),
        (dx, dy) => size(at[0] + dx, at[1] + dy),
    );
    // a smaller window keeps it on screen
    addEventListener('resize', () => {
        if (node.classList.contains('st-sized')) size(w, h);
        if (node.classList.contains('st-placed')) place(x, y);
    });

    /** the chapter beside one, across books, or none at either end */
    const beside = (
        b: Book,
        ch: number,
        by: 1 | -1,
    ): [Book, number] | undefined => {
        if (b.chapters[ch - 1 + by] !== undefined) return [b, ch + by];
        const next = byOrder.get(b.order + by);
        return next && [next, by > 0 ? 1 : next.chapters.length];
    };

    const whole = (b: Book, ch: number): Span => [
        verse(b.order, ch, 1),
        verse(b.order, ch, b.chapters[ch - 1] ?? 1),
    ];

    /** what was shown last, to go back to from choosing */
    let seen: [Span, Way] | undefined;
    let choosing = false;

    /** swap the body for something to choose from */
    const offer = (name: string, ...parts: (Node | string)[]): void => {
        asked++;
        choosing = true;
        unlight();
        tell();
        named.textContent = name;
        body.replaceChildren(...parts);
        motion.fade(body);
        scroller.scrollTop = 0;
    };
    const pick = (
        text: string,
        chosen: () => void,
        current: boolean,
    ): HTMLButtonElement => {
        const b = button(text, chosen, 'st-reader-pick');
        if (current) b.setAttribute('aria-current', 'true');
        return b;
    };
    const here = (): Book | undefined =>
        seen && byOrder.get(bookOf(seen[0][0]));

    const seeking = (): boolean => !bar.hidden;
    /** the verses in the passage the search falls in, and the one it's at */
    let spots: Range[][] = [];
    let spot = 0;
    /** how far down the results were left */
    let left = 0;
    let typing = 0;
    /** the latest search, so a slow one never lands over a newer */
    let sought = 0;

    const unlight = (): void => {
        spots = [];
        spot = 0;
        if (!('highlights' in CSS)) return;
        CSS.highlights.delete('st-found');
        CSS.highlights.delete('st-found-at');
    };
    /** say how the search stands, and show the ways along it when there are any */
    const tell = (text = ''): void => {
        tally.textContent = text;
        prior.hidden = next.hidden = spots.length < 2;
        within.setAttribute('aria-pressed', String(!wide));
        across.setAttribute('aria-pressed', String(wide));
    };
    /** light the verse the search is at above the rest, and bring it into sight */
    const point = (move: boolean): void => {
        const at = spots[spot];
        if (at && 'highlights' in CSS)
            CSS.highlights.set('st-found-at', new Highlight(...at));
        tell(at ? `${spot + 1} of ${spots.length}` : 'None here');
        const r = move && at?.[0]?.getBoundingClientRect();
        if (!r) return;
        const box = scroller.getBoundingClientRect();
        if (r.top < box.top + 24 || r.bottom > box.bottom - 24)
            scroller.scrollTop += r.top - box.top - box.height / 3;
    };
    /** find the search in the passage open */
    const light = (move: boolean): void => {
        unlight();
        const words = wordsIn(query.value);
        if (!seeking() || !words.length) return tell();
        for (const one of body.querySelectorAll('.st-verse')) {
            const t = one.lastChild;
            if (!(t instanceof Text)) continue;
            const ranges = found(t.data, words).map(([a, b]) => {
                const r = new Range();
                r.setStart(t, a);
                r.setEnd(t, b);
                return r;
            });
            if (ranges.length) spots.push(ranges);
        }
        if ('highlights' in CSS)
            CSS.highlights.set('st-found', new Highlight(...spots.flat()));
        // a verse opened from the results comes first
        if (wide)
            spot = Math.max(
                0,
                spots.findIndex(
                    ([r]) => !!r?.startContainer.parentElement?.closest('mark'),
                ),
            );
        point(move);
    };
    /** to the next verse the search falls in, or the one before, round and round */
    const hop = (by: 1 | -1): void => {
        if (!spots.length) return;
        spot = (spot + by + spots.length) % spots.length;
        point(true);
    };

    /** a verse the search falls in, its words picked out, which opens its chapter */
    const hit = (
        b: Book,
        ch: number,
        n: number,
        line: string,
        at: [number, number][],
    ): HTMLElement => {
        const v = verse(b.order, ch, n);
        const row = button(
            '',
            () => {
                left = scroller.scrollTop;
                void show([v, v], 'chapters');
            },
            'st-seek-hit',
        );
        const said = el('span', 'st-seek-said');
        let from = 0;
        for (const [a, z] of at) {
            said.append(
                line.slice(from, a),
                el('mark', 'st-seek-word', line.slice(a, z)),
            );
            from = z;
        }
        said.append(line.slice(from));
        row.append(el('span', 'st-seek-ref', `${b.name} ${ch}:${n}`), said);
        return row;
    };

    /** put something in the body in place of the passage */
    const fill = (...parts: (Node | string)[]): void => {
        choosing = true;
        named.textContent = 'Whole Bible';
        results.replaceChildren(...parts);
        body.replaceChildren(results);
        scroller.scrollTop = 0;
    };

    /** search every book, the results taking the passage's place */
    const searchAll = async (down: number): Promise<void> => {
        const turn = ++sought;
        const words = wordsIn(query.value);
        unlight();
        tell();
        // a letter alone would find nearly everything
        if (words.join('').length < 2) {
            if (choosing && seen) await show(...seen);
            return;
        }
        const ask = ++asked;
        const current = (): boolean => ask === asked && turn === sought;
        const slow = setTimeout(() => {
            if (current()) fill(el('p', 'st-reader-wait', 'Searching…'));
        }, patience);
        let all: BookText[];
        try {
            all = await Promise.all(books.map(text));
        } catch {
            all = [];
        }
        clearTimeout(slow);
        if (!current()) return;
        if (!all.length)
            return fill(
                el(
                    'p',
                    'st-reader-wait',
                    "The Bible didn't load. Try again in a moment.",
                ),
            );
        const hits: Parameters<typeof hit>[] = [];
        books.forEach((b, i) =>
            all[i]?.verses.forEach((lines, c) =>
                lines.forEach((line, n) => {
                    const at = found(line, words);
                    if (at.length) hits.push([b, c + 1, n + 1, line, at]);
                }),
            ),
        );
        tell(
            hits.length
                ? `${hits.length.toLocaleString('en-GB')} verse${hits.length === 1 ? '' : 's'}`
                : 'None',
        );
        const list = el('div', 'st-seek-list');
        const more = button('', () => lay(), 'st-reader-more');
        const lay = (): void => {
            const n = list.childElementCount;
            list.append(...hits.slice(n, n + batch).map((h) => hit(...h)));
            const rest = hits.length - list.childElementCount;
            more.hidden = rest <= 0;
            more.textContent = `Show ${Math.min(rest, batch)} more`;
        };
        lay();
        // enough of them to get back down to where it was left
        fill(
            hits.length
                ? list
                : el('p', 'st-reader-wait', 'Nothing in the Bible matches.'),
            more,
        );
        while (
            down &&
            !more.hidden &&
            scroller.scrollHeight < down + scroller.clientHeight
        )
            lay();
        scroller.scrollTop = down;
    };

    /** search again, wherever it's looking; the results are scrolled down this far */
    const look = async (down = 0): Promise<void> => {
        clearTimeout(typing);
        if (wide) return searchAll(down);
        sought++;
        if (choosing && seen) await show(...seen);
        else light(true);
    };
    const seek = (): void => {
        bar.hidden = false;
        glass.setAttribute('aria-pressed', 'true');
        wide = false;
        tell();
        query.focus();
        query.select();
        void look();
    };
    /** the search put away, whatever's in the body left alone */
    const hush = (): void => {
        clearTimeout(typing);
        sought++;
        bar.hidden = true;
        glass.setAttribute('aria-pressed', 'false');
        query.value = '';
        left = 0;
        unlight();
    };
    /** done searching, back to the passage */
    const endSeek = (): void => {
        hush();
        if (choosing && seen) void show(...seen);
        node.focus({ preventScroll: true });
    };
    query.addEventListener('input', () => {
        clearTimeout(typing);
        left = 0;
        typing = window.setTimeout(() => void look(), wide ? rest : 0);
    });
    query.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        hop(e.shiftKey ? -1 : 1);
    });

    /** every book, by testament */
    const choose = (): void => {
        const at = here();
        const testament = (label: string, of: Book['testament']): HTMLElement =>
            el(
                'section',
                'st-reader-group',
                el('h4', 'st-panel-label', label),
                el(
                    'div',
                    'st-reader-books',
                    ...books
                        .filter((b) => b.testament === of)
                        .map((b) =>
                            pick(b.name, () => chapterList(b), b === at),
                        ),
                ),
            );
        offer(
            'Books',
            testament('Old Testament', 'old'),
            testament('New Testament', 'new'),
        );
    };

    /** a book's chapters, or straight in when it has only one */
    const chapterList = (b: Book): void => {
        if (b.chapters.length === 1) return void show(whole(b, 1), 'chapter');
        const at = here() === b && seen ? chapterOf(seen[0][0]) : 0;
        offer(
            b.name,
            button('All books', choose, 'st-reader-step st-reader-back'),
            el(
                'div',
                'st-reader-chapters',
                ...b.chapters.map((_, i) =>
                    pick(
                        String(i + 1),
                        () => void show(whole(b, i + 1), 'chapter'),
                        i + 1 === at,
                    ),
                ),
            ),
        );
    };

    const show = async (span: Span, way: Way): Promise<void> => {
        const ask = ++asked;
        seen = [span, way];
        choosing = false;
        const book = byOrder.get(bookOf(span[0]));
        if (!book) return;
        const first = chapterOf(span[0]);
        // a run across books reads to the end of the first
        const across = bookOf(span[1]) !== book.order;
        const last = across ? book.chapters.length : chapterOf(span[1]);
        const end = across ? whole(book, last)[1] : span[1];
        // a run of whole chapters is already all there is
        if (
            way === 'verses' &&
            verseOf(span[0]) === 1 &&
            end === whole(book, last)[1]
        )
            way = 'chapters';
        const chapters = `${book.name} ${first}${last > first ? `–${last}` : ''}`;
        named.textContent =
            way === 'chapter'
                ? `${book.name} ${first}`
                : spanLabel(span, byOrder);
        const fresh = motion.slideIn(node);
        if (fresh) body.replaceChildren();
        const slow = setTimeout(() => {
            if (ask === asked)
                body.replaceChildren(
                    el('p', 'st-reader-wait', `Opening ${book.name}…`),
                );
        }, patience);
        let words: string[][];
        let heads: Heading[];
        try {
            ({ verses: words, heads } = await text(book));
        } catch {
            words = [];
            heads = [];
        }
        clearTimeout(slow);
        if (ask !== asked) return;
        if (!words.length) {
            body.replaceChildren(
                el(
                    'p',
                    'st-reader-wait',
                    `${book.name} didn't load. Try again in a moment.`,
                ),
            );
            return;
        }

        /** false for a run of whole chapters, where there's nothing to pick out */
        const cited = verseOf(span[0]) !== 1 || end !== whole(book, last)[1];
        const marks: HTMLElement[] = [];
        const parts: HTMLElement[] = [];
        for (let ch = first; ch <= last; ch++) {
            const lines = words[ch - 1] ?? [];
            // just the verses: the cited part of each chapter they run through
            const from =
                way === 'verses' && ch === first ? verseOf(span[0]) : 1;
            const to =
                way === 'verses' && ch === last ? verseOf(end) : lines.length;
            const flow: HTMLElement[] = [];
            let p = el('p', 'st-reader-text');
            for (let n = from; n <= to; n++) {
                // a heading breaks the text, and starts it afresh beneath
                const above = heads.filter(
                    (h) => h.chapter === ch && h.verse === n,
                );
                if (above.length) {
                    if (p.childNodes.length) flow.push(p);
                    p = el('p', 'st-reader-text');
                    for (const h of above)
                        flow.push(
                            el(
                                'h5',
                                `st-reader-heading st-reader-heading-${h.level}`,
                                h.text,
                            ),
                        );
                }
                const v = verse(book.order, ch, n);
                const marked =
                    way === 'chapters' && cited && v >= span[0] && v <= end;
                const one = el(
                    marked ? 'mark' : 'span',
                    'st-verse',
                    el('sup', 'st-verse-num', String(n)),
                    lines[n - 1] ?? '',
                );
                one.dataset.at = `${ch}:${n}`;
                if (marked) marks.push(one);
                p.append(one, ' ');
            }
            parts.push(
                el(
                    'section',
                    'st-reader-chapter',
                    // only where there's more than one, or the whole of one
                    last > first || way !== 'verses'
                        ? el(
                              'h4',
                              'st-panel-label',
                              button(
                                  `${book.name} ${ch}`,
                                  () => chapterList(book),
                                  'st-reader-label',
                              ),
                          )
                        : '',
                    ...flow,
                    p,
                ),
            );
        }

        const step = (by: 1 | -1): HTMLElement => {
            const to = beside(book, by > 0 ? last : first, by);
            return to
                ? button(
                      `${to[0].name} ${to[1]}`,
                      () => void show(whole(...to), 'chapter'),
                      `st-reader-step ${by > 0 ? 'st-reader-on' : 'st-reader-back'}`,
                  )
                : el('span');
        };
        body.replaceChildren(
            seeking() && wide
                ? button(
                      'Back to the results',
                      () => void look(left),
                      'st-reader-step st-reader-back',
                  )
                : '',
            ...parts,
            way === 'verses'
                ? button(
                      `Read all of ${chapters}`,
                      () => void show(span, 'chapters'),
                      'st-reader-more',
                  )
                : '',
            way === 'chapters' && cited
                ? button(
                      `Show only ${spanLabel(span, byOrder)}`,
                      () => void show(span, 'verses'),
                      'st-reader-more',
                  )
                : '',
            way === 'verses'
                ? ''
                : el('nav', 'st-reader-foot', step(-1), step(1)),
            el('p', 'st-reader-credit', 'Berean Standard Bible'),
        );
        if (!fresh) motion.fade(body);
        // the cited verses in sight, a little of what leads up to them above
        const mark = marks[0];
        scroller.scrollTop = mark
            ? mark.getBoundingClientRect().top -
              scroller.getBoundingClientRect().top +
              scroller.scrollTop -
              48
            : 0;
        light(!mark);
    };

    /** each chapter's words, fetched the first time any are asked for */
    const wordFiles = new Map<string, Promise<Record<number, Word[]>>>();
    const wordsOf = (b: Book, ch: number): Promise<Record<number, Word[]>> => {
        const path = `${b.osis}/${ch}`;
        let got = wordFiles.get(path);
        if (!got) {
            got = fetch(`/words/${path}.json`).then((r) => {
                if (!r.ok) throw new Error(`${path}: ${r.status}`);
                return r.json() as Promise<Record<number, Word[]>>;
            });
            got.catch(() => wordFiles.delete(path));
            wordFiles.set(path, got);
        }
        return got;
    };

    /** the file of meanings a Strong's number is kept in */
    const bucketOf = (strong: string): string | undefined => {
        const m = /^([HG])(\d+)$/.exec(strong);
        return m ? `${m[1]}${Math.floor(Number(m[2]) / 100)}` : undefined;
    };
    const meaningFiles = new Map<string, Promise<Record<string, Meaning>>>();
    const meaningsOf = (bucket: string): Promise<Record<string, Meaning>> => {
        let got = meaningFiles.get(bucket);
        if (!got) {
            got = fetch(`/words/meanings/${bucket}.json`).then((r) => {
                if (!r.ok) throw new Error(`${bucket}: ${r.status}`);
                return r.json() as Promise<Record<string, Meaning>>;
            });
            got.catch(() => meaningFiles.delete(bucket));
            meaningFiles.set(bucket, got);
        }
        return got;
    };
    /** a link out, opening in a new tab */
    const outLink = (text: string, href: string): HTMLAnchorElement => {
        const a = el('a', 'st-panel-ref', text);
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener';
        return a;
    };

    /** a web search for a Strong's number, like "Strong's Hebrew 1254" */
    const strongSearch = (strong: string): string =>
        `https://www.google.com/search?q=${encodeURIComponent(
            `Strong's ${strong[0] === 'G' ? 'Greek' : 'Hebrew'} ${strong.slice(1)}`,
        )}`;

    /** the text picked out in the passage, if any */
    const picked = (): Range | undefined => {
        const sel = getSelection();
        if (!open() || choosing || !sel || sel.isCollapsed || !sel.rangeCount)
            return undefined;
        const range = sel.getRangeAt(0);
        return body.contains(range.commonAncestorContainer) ? range : undefined;
    };

    /** the button just under the picked text, or over it near the foot */
    const offerLift = (): void => {
        const range = picked();
        lift.hidden = !range;
        if (!range) return;
        const r = range.getBoundingClientRect();
        const box = node.getBoundingClientRect();
        const w = lift.offsetWidth;
        const h = lift.offsetHeight;
        const left = clamp(
            r.left - box.left + r.width / 2 - w / 2,
            8,
            box.width - w - 8,
        );
        const below = r.bottom - box.top + 6;
        const top =
            below + h > box.height - 8 ? r.top - box.top - h - 6 : below;
        lift.style.left = `${left}px`;
        lift.style.top = `${top}px`;
    };
    document.addEventListener('selectionchange', offerLift);
    scroller.addEventListener('scroll', offerLift);

    const names: Record<Word[5], string> = {
        H: 'Hebrew',
        A: 'Aramaic',
        G: 'Greek',
    };
    const tongues: Record<Word[5], string> = { H: 'he', A: 'arc', G: 'grc' };

    /** the words under the text picked out, verse by verse, in the English's order */
    const original = async (): Promise<void> => {
        const range = picked();
        const book = here();
        if (!range || !book) return;
        const parts: {
            ch: number;
            v: number;
            text: string;
            from: number;
            to: number;
        }[] = [];
        for (const one of body.querySelectorAll<HTMLElement>('.st-verse')) {
            const t = one.lastChild;
            if (!(t instanceof Text) || !range.intersectsNode(t)) continue;
            const from = range.startContainer === t ? range.startOffset : 0;
            const to = range.endContainer === t ? range.endOffset : t.length;
            const [ch = 0, v = 0] = (one.dataset.at ?? '')
                .split(':')
                .map(Number);
            if (to > from) parts.push({ ch, v, text: t.data, from, to });
        }
        const first = parts[0];
        const last = parts[parts.length - 1];
        if (!first || !last) return;
        lift.hidden = true;
        let files: Record<number, Word[]>[];
        try {
            files = await Promise.all(
                [...new Set(parts.map((p) => p.ch))].map((ch) =>
                    wordsOf(book, ch),
                ),
            );
        } catch {
            files = [];
        }
        const byChapter = new Map(
            [...new Set(parts.map((p) => p.ch))].map((ch, i) => [ch, files[i]]),
        );
        const tongue = new Set<Word[5]>();
        const chosen = parts.map(({ ch, v, from, to }) =>
            (byChapter.get(ch)?.[v] ?? []).filter(
                ([a, b]) =>
                    a >= 0 &&
                    (a === b ? a >= from && a < to : a < to && b > from),
            ),
        );
        // what each word means, a hundred Strong's numbers to a file
        const buckets = [
            ...new Set(
                chosen
                    .flat()
                    .map((w) => bucketOf(w[6]))
                    .filter((b): b is string => !!b),
            ),
        ];
        const known = new Map<string, Record<string, Meaning>>();
        await Promise.all(
            buckets.map((b) =>
                meaningsOf(b).then(
                    (m) => void known.set(b, m),
                    () => undefined,
                ),
            ),
        );
        const meaning = (strong: string): Meaning | undefined =>
            known.get(bucketOf(strong) ?? '')?.[strong];
        const sections = parts.map(({ ch, v, text }, i) => {
            const words = chosen[i] ?? [];
            for (const w of words) tongue.add(w[5]);
            return el(
                'section',
                'st-words-verse',
                parts.length > 1
                    ? el('h4', 'st-panel-label', `${book.name} ${ch}:${v}`)
                    : '',
                words.length
                    ? el(
                          'ol',
                          'st-words',
                          ...words.map(
                              ([a, b, word, sound, grammar, lang, strong]) => {
                                  // the word itself looks up its Strong's number
                                  const said = strong
                                      ? outLink(word, strongSearch(strong))
                                      : el('span', '', word);
                                  said.className = 'st-word-original';
                                  if (strong)
                                      said.title = `Search for Strong's ${strong}`;
                                  said.lang = tongues[lang];
                                  if (lang !== 'G') said.dir = 'rtl';
                                  const [gloss, definition] =
                                      meaning(strong) ?? [];
                                  return el(
                                      'li',
                                      'st-word',
                                      el(
                                          'div',
                                          'st-word-top',
                                          said,
                                          el('span', 'st-word-sound', sound),
                                      ),
                                      el(
                                          'p',
                                          'st-word-english',
                                          a === b
                                              ? el(
                                                    'span',
                                                    'st-word-none',
                                                    'not in the English',
                                                )
                                              : text.slice(a, b),
                                      ),
                                      gloss
                                          ? el(
                                                'p',
                                                'st-word-meaning',
                                                el(
                                                    'span',
                                                    'st-word-key',
                                                    'Means',
                                                ),
                                                gloss,
                                            )
                                          : '',
                                      el(
                                          'p',
                                          'st-word-grammar',
                                          [grammar, strong]
                                              .filter(Boolean)
                                              .join(' · '),
                                      ),
                                      definition
                                          ? el(
                                                'details',
                                                'st-word-more',
                                                el('summary', '', 'Definition'),
                                                el(
                                                    'p',
                                                    'st-word-definition',
                                                    definition,
                                                ),
                                            )
                                          : '',
                                  );
                              },
                          ),
                      )
                    : el(
                          'p',
                          'st-reader-wait',
                          files.length
                              ? 'No word for word for this part.'
                              : "The words didn't load. Try again in a moment.",
                      ),
            );
        });
        const label = spanLabel(
            [
                verse(book.order, first.ch, first.v),
                verse(book.order, last.ch, last.v),
            ],
            byOrder,
        );
        offer(
            label,
            seen
                ? button(
                      'Back to the passage',
                      () => void show(...seen!),
                      'st-reader-step st-reader-back',
                  )
                : el('span'),
            el(
                'p',
                'st-panel-label st-words-tongue',
                [...tongue].map((t) => names[t]).join(' and ') ||
                    'Word for word',
            ),
            ...sections,
            known.size
                ? el(
                      'p',
                      'st-reader-credit',
                      'Meanings from the ',
                      outLink(
                          'STEPBible brief lexicons',
                          'https://STEPBible.github.io/STEPBible-Data',
                      ),
                      ', Tyndale House and STEPBible.org (CC BY 4.0)',
                  )
                : '',
        );
    };

    // Escape lets go of the passage before anything else
    window.addEventListener(
        'keydown',
        (e) => {
            // a pinned passage stays, and Escape goes on to the timeline
            if (e.key !== 'Escape' || !open()) return;
            // searching, it ends the search first
            if (seeking() && node.contains(document.activeElement)) {
                e.preventDefault();
                e.stopImmediatePropagation();
                return endSeek();
            }
            // choosing, it goes back to the passage first
            if (choosing && seen) {
                e.preventDefault();
                e.stopImmediatePropagation();
                return void show(...seen);
            }
            if (pinned()) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            close();
        },
        true,
    );

    return {
        node,
        read: (span) => {
            if (!open()) from = document.activeElement;
            void show(span, 'verses');
            node.focus({ preventScroll: true });
        },
        shut,
        toggle: () => {
            if (open()) return close();
            from = document.activeElement;
            free = true;
            const first = books[0];
            if (seen) void show(...seen);
            else if (first) void show(whole(first, 1), 'chapter');
            node.focus({ preventScroll: true });
        },
        open,
        place: () => {
            if (!open() || !seen) return undefined;
            const was = seen;
            return () => void show(...was);
        },
        pinned,
    };
};
