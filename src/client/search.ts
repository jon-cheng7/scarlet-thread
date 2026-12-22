// The search over everything: Ctrl+F, or the dock's Search, opens a box over the page. What's
// typed finds entries on every timeline, people and places, milestones, promises, threads and
// the Bible's own words, grouped by kind; arrows and Enter go to one, Escape puts it away

import type { Book, BookText, Span } from '../shared/data.ts';
import { verse } from '../shared/refs.ts';
import { button, el } from './dom.ts';
import { found, wordsIn } from './find.ts';
import { load } from './load.ts';

/** something to find: what it's called, the other names it goes by, a line under it, and what
 * picking it does */
export type Findable = {
    title: string;
    names?: string[];
    about?: string;
    go: () => void;
};

/** a kind of thing to find, under its heading */
export type Kind = { title: string; items: () => Findable[] };

/** how many of a kind show, and of the verses */
const most = 6;
const mostVerses = 8;
/** how long after the last letter the Bible's words are searched */
const rest = 200;

export const search = ({
    kinds,
    books,
    read,
}: {
    kinds: Kind[];
    books: Book[];
    /** open a run of verses */
    read: (span: Span) => void;
}): { node: HTMLElement; open: () => void } => {
    const query = el('input', 'st-find-input');
    query.type = 'search';
    query.placeholder = 'Search events, people, places and the Bible';
    query.autocomplete = 'off';
    query.spellcheck = false;
    query.setAttribute('aria-label', 'Search everything');
    const close = button('×', () => shut(), 'st-find-close');
    close.setAttribute('aria-label', 'Close');
    const list = el('div', 'st-find-list');
    const box = el(
        'div',
        'st-find-box',
        el('div', 'st-find-head', query, close),
        list,
    );
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Search');
    const node = el('div', 'st-find', box);
    node.hidden = true;
    node.addEventListener('mousedown', (e) => {
        if (e.target === node) shut();
    });

    /** the rows shown, in order, and the one the arrows are on */
    let rows: HTMLButtonElement[] = [];
    let on = 0;
    const light = (i: number): void => {
        on = Math.max(0, Math.min(i, rows.length - 1));
        rows.forEach((r, k) => r.classList.toggle('st-on', k === on));
        rows[on]?.scrollIntoView({ block: 'nearest' });
    };

    /** a row, its matched words marked */
    const row = (
        title: string,
        words: string[],
        about: string | undefined,
        go: () => void,
    ): HTMLButtonElement => {
        const said = el('span', 'st-find-title');
        let from = 0;
        for (const [a, z] of found(title, words)) {
            said.append(
                title.slice(from, a),
                el('mark', 'st-seek-word', title.slice(a, z)),
            );
            from = z;
        }
        said.append(title.slice(from));
        const r = button(
            '',
            () => {
                shut();
                go();
            },
            'st-find-row',
        );
        r.append(said, ...(about ? [el('span', 'st-find-about', about)] : []));
        r.addEventListener('mousemove', () => {
            const i = rows.indexOf(r);
            if (i !== on) light(i);
        });
        return r;
    };
    const group = (
        title: string,
        items: HTMLElement[],
        more = 0,
    ): HTMLElement =>
        el(
            'section',
            'st-find-group',
            el('h3', 'st-pick-label', title),
            ...items,
            ...(more
                ? [
                      el(
                          'p',
                          'st-find-more',
                          `and ${more.toLocaleString('en-GB')} more`,
                      ),
                  ]
                : []),
        );

    /** the books' words, loaded once they're first searched */
    let texts: Promise<BookText[]> | undefined;
    let typing = 0;
    let asked = 0;

    /** the best first: those that start with what's typed, then by where it falls */
    const rank = (words: string[], f: Findable): number | undefined => {
        const at = [f.title, ...(f.names ?? [])]
            .map((t) => found(t, words)[0]?.[0])
            .filter((n): n is number => n !== undefined);
        return at.length ? Math.min(...at) : undefined;
    };

    const look = (): void => {
        const ask = ++asked;
        clearTimeout(typing);
        const words = wordsIn(query.value);
        const groups: HTMLElement[] = [];
        rows = [];
        // a letter alone would find nearly everything
        if (words.join('').length >= 2)
            for (const k of kinds) {
                const hits = k.items().flatMap((f) => {
                    const r = rank(words, f);
                    return r === undefined ? [] : [{ f, r }];
                });
                hits.sort(
                    (a, b) => a.r - b.r || a.f.title.length - b.f.title.length,
                );
                const shown = hits
                    .slice(0, most)
                    .map(({ f }) => row(f.title, words, f.about, f.go));
                if (shown.length) {
                    rows.push(...shown);
                    groups.push(
                        group(k.title, shown, hits.length - shown.length),
                    );
                }
            }
        list.replaceChildren(
            ...groups,
            ...(words.join('').length >= 2
                ? [el('p', 'st-find-wait', 'Searching the Bible…')]
                : []),
        );
        light(0);
        if (words.join('').length < 2) return;
        typing = window.setTimeout(() => void verses(ask, words), rest);
    };

    /** the verses the words are in, after the rest */
    const verses = async (ask: number, words: string[]): Promise<void> => {
        texts ??= Promise.all(
            books.map((b) => load<BookText>(`text/${b.osis}.json`)),
        );
        let all: BookText[];
        try {
            all = await texts;
        } catch {
            texts = undefined;
            all = [];
        }
        if (ask !== asked) return;
        list.querySelector('.st-find-wait')?.remove();
        const hits: HTMLButtonElement[] = [];
        let count = 0;
        books.forEach((b, i) =>
            all[i]?.verses.forEach((lines, c) =>
                lines.forEach((line, n) => {
                    if (!found(line, words).length) return;
                    if (++count > mostVerses) return;
                    const v = verse(b.order, c + 1, n + 1);
                    hits.push(
                        row(line, words, `${b.name} ${c + 1}:${n + 1}`, () =>
                            read([v, v]),
                        ),
                    );
                }),
            ),
        );
        if (!hits.length) {
            if (!rows.length)
                list.append(el('p', 'st-find-wait', 'Nothing matches.'));
            return;
        }
        rows.push(...hits);
        list.append(group('In the Bible', hits, count - hits.length));
        light(on);
    };

    query.addEventListener('input', look);
    query.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            light(on + (e.key === 'ArrowDown' ? 1 : -1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            rows[on]?.click();
        }
    });

    /** whatever had the keys before, to hand them back */
    let before: Element | null = null;
    const open = (): void => {
        if (node.hidden) before = document.activeElement;
        node.hidden = false;
        query.focus();
        query.select();
        look();
    };
    const shut = (): void => {
        if (node.hidden) return;
        node.hidden = true;
        asked++;
        clearTimeout(typing);
        if (before instanceof HTMLElement)
            before.focus({ preventScroll: true });
    };

    window.addEventListener(
        'keydown',
        (e) => {
            if (
                (e.ctrlKey || e.metaKey) &&
                !e.altKey &&
                e.key.toLowerCase() === 'f'
            ) {
                e.preventDefault();
                e.stopImmediatePropagation();
                open();
            } else if (e.key === 'Escape' && !node.hidden) {
                e.preventDefault();
                e.stopImmediatePropagation();
                shut();
            }
        },
        true,
    );

    return { node, open };
};
