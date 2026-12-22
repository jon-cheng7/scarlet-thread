// The books view: all 66 books in order, gathered under the sections of a lens over the text.
// Each chapter is a small cell that opens it to read, and a book split between sections shows its
// chapters in each. A story thread can be lit across them, whatever the lens

import type { Book, ExtraBook, Lens, LensRange, Span } from '../shared/data.ts';
import { bookOf, chapterOf, verse } from '../shared/refs.ts';
import { button, el } from './dom.ts';

/** a story thread to light: each stop, and the passages it's told in */
export type Lit = {
    title: string;
    about: string;
    stops: {
        title: string;
        says: string;
        /** the passages the thread quotes */
        quoted: Span[];
        /** the rest of the passages that tell of it */
        also: Span[];
    }[];
};

/** a run of one book's chapters that all fall in the same section, and the books only a Catholic
 * Bible has that come after it */
type Piece = { book: Book; first: number; last: number; extras: ExtraBook[] };

/** the section a chapter falls in, by its first verse */
const sectionOf = (
    ranges: LensRange<number>[],
    book: Book,
    chapter: number,
): LensRange<number> | undefined => {
    const v = verse(book.order, chapter, 1);
    return ranges.find((r) =>
        [r, ...(r.also ?? [])].some(
            ({ from, until }) =>
                from !== undefined &&
                until !== undefined &&
                from <= v &&
                v <= until,
        ),
    );
};

const whole = (p: Piece): boolean =>
    p.first === 1 && p.last === p.book.chapters.length;

const chapters = (p: Piece): string =>
    p.first === p.last ? String(p.first) : `${p.first}–${p.last}`;

/** what a run of pieces covers, as people write it: 'Genesis 3–8', 'Matthew – John' */
const run = (pieces: Piece[]): string => {
    const a = pieces[0];
    const b = pieces[pieces.length - 1];
    if (!a || !b) return '';
    if (a === b)
        return whole(a) ? a.book.name : `${a.book.name} ${chapters(a)}`;
    const start = a.first === 1 ? a.book.name : `${a.book.name} ${a.first}`;
    const end =
        b.last === b.book.chapters.length
            ? b.book.name
            : `${b.book.name} ${b.last}`;
    return `${start} – ${end}`;
};

/** what a section covers, each run of books on its own: 'Joshua – Esther, Acts' */
const covers = (pieces: Piece[]): string => {
    const runs: Piece[][] = [];
    for (const p of pieces) {
        const last = runs.at(-1);
        const before = last?.at(-1);
        if (last && before && p.book.order === before.book.order + 1)
            last.push(p);
        else runs.push([p]);
    }
    return runs.map(run).join(', ');
};

/** a chapter's own span */
const spanOf = (book: Book, c: number): Span => [
    verse(book.order, c, 1),
    verse(book.order, c, book.chapters[c - 1] ?? 1),
];
const meets = (a: Span, b: Span): boolean => a[0] <= b[1] && b[0] <= a[1];

const piece = (
    p: Piece,
    read: (span: Span) => void,
    lit: Lit | undefined,
): HTMLElement => {
    const cells: HTMLElement[] = [];
    /** the thread's stops quoted from here, each with where it first is */
    const stops = (lit?.stops ?? []).flatMap((s) => {
        const at = s.quoted.find((q) =>
            meets(q, [spanOf(p.book, p.first)[0], spanOf(p.book, p.last)[1]]),
        );
        return at ? [{ s, at }] : [];
    });
    let touched = false;
    const more = p.extras.filter((b) => b.adds);
    for (let c = p.first; c <= p.last; c++) {
        const span = spanOf(p.book, c);
        const cell = el('button', 'st-chapter');
        cell.type = 'button';
        const here = (lit?.stops ?? []).filter((s) =>
            [...s.quoted, ...s.also].some((q) => meets(q, span)),
        );
        if (here.length) {
            touched = true;
            const quoted = here.some((s) =>
                s.quoted.some((q) => meets(q, span)),
            );
            cell.classList.add(quoted ? 'st-lit' : 'st-lit-also');
        }
        cell.title = [`${p.book.name} ${c}`, ...here.map((s) => s.title)].join(
            '\n',
        );
        cell.setAttribute(
            'aria-label',
            [`${p.book.name} ${c}`, ...here.map((s) => s.title)].join(', '),
        );
        cell.addEventListener('click', () => read(span));
        cells.push(cell);
    }
    const node = el(
        'div',
        'st-book',
        el(
            'span',
            'st-book-name',
            p.book.name,
            whole(p) ? '' : el('span', 'st-book-chapters', ` ${chapters(p)}`),
        ),
        el('span', 'st-chapters', ...cells, ...more.flatMap(outlines)),
        ...more.map((b) => el('span', 'st-book-about', b.about)),
        ...stops
            .sort((a, b) => a.at[0] - b.at[0])
            .map(({ s, at }) => {
                const row = button('', () => read(at), 'st-book-stop');
                row.append(
                    el('span', 'st-book-chapters', `${chapterOf(at[0])} `),
                    s.title,
                );
                row.title = s.says;
                return row;
            }),
    );
    if (lit && !touched) node.classList.add('st-unlit');
    return node;
};

/** an extra book's chapters, only outlined, as there's no text of them here */
const outlines = (b: ExtraBook): HTMLElement[] =>
    Array.from({ length: b.last - b.first + 1 }, (_, i) => {
        const cell = el('span', 'st-chapter st-chapter-extra');
        cell.title = `${b.name} ${b.first + i}`;
        return cell;
    });

const extra = (b: ExtraBook, lit: Lit | undefined): HTMLElement =>
    el(
        'div',
        lit ? 'st-book st-unlit' : 'st-book',
        el('span', 'st-book-name', b.name),
        el('span', 'st-chapters', ...outlines(b)),
        el('span', 'st-book-about', b.about),
    );

const section = (
    title: string,
    pieces: Piece[],
    read: (span: Span) => void,
    lit: Lit | undefined,
    note?: string,
): HTMLElement =>
    el(
        'section',
        'st-sect',
        el('h2', 'st-sect-name', title),
        pieces.length ? el('p', 'st-sect-span', covers(pieces)) : '',
        note ? el('p', 'st-sect-note', note) : '',
        pieces.length
            ? el(
                  'div',
                  'st-sect-books',
                  ...pieces.flatMap((p) => [
                      piece(p, read, lit),
                      ...p.extras
                          .filter((b) => !b.adds)
                          .map((b) => extra(b, lit)),
                  ]),
              )
            : '',
    );

/** the thread lit, above the books: what it's about, and how far it runs */
const thread = (lit: Lit): HTMLElement => {
    const n = new Set(
        lit.stops.flatMap((s) => s.quoted.map((q) => bookOf(q[0]))),
    ).size;
    return el(
        'header',
        'st-lit-head',
        el('h2', 'st-lit-title', lit.title),
        el('p', 'st-lit-about', lit.about),
        el(
            'p',
            'st-lit-key',
            `${lit.stops.length} stops in ${n} books. `,
            el('span', 'st-chapter st-lit'),
            ' quoted by the thread, ',
            el('span', 'st-chapter st-lit-also'),
            ' other passages on the same events',
        ),
    );
};

export const canon = (
    books: Book[],
    lens: Lens<number> | undefined,
    /** open a chapter to read */
    read: (span: Span) => void,
    lit?: Lit,
    /** the books only a Catholic Bible has, to set in their places */
    extras: ExtraBook[] = [],
): HTMLElement => {
    const ranges = lens?.ranges ?? [];
    const pieces = new Map<LensRange<number> | undefined, Piece[]>();
    for (const book of [...books].sort((a, b) => a.order - b.order))
        for (let c = 1; c <= book.chapters.length; c++) {
            const r = sectionOf(ranges, book, c);
            const list = pieces.get(r) ?? [];
            pieces.set(r, list);
            const last = list[list.length - 1];
            if (last?.book === book && last.last === c - 1) last.last = c;
            else list.push({ book, first: c, last: c, extras: [] });
        }
    const placeOf = (
        osis: string,
    ): { r: LensRange<number> | undefined; piece: Piece } | undefined => {
        for (const [r, list] of pieces)
            for (const piece of list)
                if (
                    piece.book.osis === osis &&
                    piece.last === piece.book.chapters.length
                )
                    return { r, piece };
        return undefined;
    };
    for (const b of extras) {
        const after = placeOf(b.after);
        const kin = placeOf(b.with ?? b.after);
        // where its kind is, right after its own neighbour if that's there too
        (after?.r === kin?.r ? after : kin)?.piece.extras.push(b);
    }
    const unplaced = pieces.get(undefined) ?? [];
    return el(
        'div',
        'st-canon',
        lit ? thread(lit) : '',
        extras.length
            ? el(
                  'p',
                  'st-extra-note',
                  "Seven more books, and longer versions of Esther and Daniel, that Catholic Bibles have and Protestant ones don't. They're in the Greek Old Testament but not the Hebrew Bible. Orthodox Bibles have them too.",
              )
            : '',
        ...ranges.map((r) =>
            section(r.title, pieces.get(r) ?? [], read, lit, r.note),
        ),
        unplaced.length
            ? section(
                  lens ? 'Not yet placed' : 'The books',
                  unplaced,
                  read,
                  lit,
              )
            : '',
    );
};
