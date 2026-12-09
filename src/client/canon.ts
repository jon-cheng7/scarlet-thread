// The books view: all 66 books in order, gathered under the sections of a lens over the text.
// Each chapter is a small cell that opens it to read, and a book split between sections shows its
// chapters in each

import type { Book, Lens, LensRange, Span } from '../shared/data.ts';
import { verse } from '../shared/refs.ts';
import { el } from './dom.ts';

/** a run of one book's chapters that all fall in the same section */
type Piece = { book: Book; first: number; last: number };

/** the section a chapter falls in, by its first verse */
const sectionOf = (
    ranges: LensRange<number>[],
    book: Book,
    chapter: number,
): LensRange<number> | undefined => {
    const v = verse(book.order, chapter, 1);
    return ranges.find(
        (r) =>
            r.from !== undefined &&
            r.until !== undefined &&
            r.from <= v &&
            v <= r.until,
    );
};

const whole = (p: Piece): boolean =>
    p.first === 1 && p.last === p.book.chapters.length;

const chapters = (p: Piece): string =>
    p.first === p.last ? String(p.first) : `${p.first}–${p.last}`;

/** what a section covers, as people write it: 'Genesis 3–8', 'Matthew – John' */
const covers = (pieces: Piece[]): string => {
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

const piece = (p: Piece, read: (span: Span) => void): HTMLElement => {
    const cells: HTMLElement[] = [];
    for (let c = p.first; c <= p.last; c++) {
        const cell = el('button', 'st-chapter');
        cell.type = 'button';
        cell.title = `${p.book.name} ${c}`;
        cell.setAttribute('aria-label', cell.title);
        cell.addEventListener('click', () =>
            read([
                verse(p.book.order, c, 1),
                verse(p.book.order, c, p.book.chapters[c - 1] ?? 1),
            ]),
        );
        cells.push(cell);
    }
    return el(
        'div',
        'st-book',
        el(
            'span',
            'st-book-name',
            p.book.name,
            whole(p) ? '' : el('span', 'st-book-chapters', ` ${chapters(p)}`),
        ),
        el('span', 'st-chapters', ...cells),
    );
};

const section = (
    title: string,
    pieces: Piece[],
    read: (span: Span) => void,
    note?: string,
): HTMLElement =>
    el(
        'section',
        'st-sect',
        el('h2', 'st-sect-name', title),
        pieces.length ? el('p', 'st-sect-span', covers(pieces)) : '',
        note ? el('p', 'st-sect-note', note) : '',
        pieces.length
            ? el('div', 'st-sect-books', ...pieces.map((p) => piece(p, read)))
            : '',
    );

export const canon = (
    books: Book[],
    lens: Lens<number> | undefined,
    /** open a chapter to read */
    read: (span: Span) => void,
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
            else list.push({ book, first: c, last: c });
        }
    const unplaced = pieces.get(undefined) ?? [];
    return el(
        'div',
        'st-canon',
        ...ranges.map((r) =>
            section(r.title, pieces.get(r) ?? [], read, r.note),
        ),
        unplaced.length
            ? section(lens ? 'Not yet placed' : 'The books', unplaced, read)
            : '',
    );
};
