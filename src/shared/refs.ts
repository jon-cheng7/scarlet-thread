// Verse references: reading 'Gen.22.1-19', 'John 3:16' or '2 Kings 18' into runs of verse numbers

import type { Book, Span, Verse } from './data.ts';

export const verse = (book: number, chapter: number, v: number): Verse =>
    book * 1_000_000 + chapter * 1_000 + v;
export const bookOf = (v: Verse): number => Math.floor(v / 1_000_000);
export const chapterOf = (v: Verse): number => Math.floor(v / 1_000) % 1_000;
export const verseOf = (v: Verse): number => v % 1_000;

/** a run as people write it: 'Genesis 12:1–9' */
export const spanLabel = (
    [first, last]: Span,
    byOrder: Map<number, Book>,
): string => {
    const a = byOrder.get(bookOf(first));
    const b = byOrder.get(bookOf(last));
    const start = `${a?.name} ${chapterOf(first)}:${verseOf(first)}`;
    if (first === last) return start;
    if (a !== b)
        return `${start} – ${b?.name} ${chapterOf(last)}:${verseOf(last)}`;
    if (chapterOf(first) === chapterOf(last))
        return `${start}–${verseOf(last)}`;
    return `${start}–${chapterOf(last)}:${verseOf(last)}`;
};

const squash = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** finds a book by any of its names, or by the start of its full name when only one fits */
export const bookFinder = (
    books: Book[],
): ((name: string) => Book | undefined) => {
    const byName = new Map<string, Book>();
    for (const b of books)
        for (const n of [b.osis, b.name, b.short, ...b.aliases])
            byName.set(squash(n), b);
    return (name) => {
        const key = squash(name);
        const exact = byName.get(key);
        if (exact || !key) return exact;
        const starts = books.filter((b) => squash(b.name).startsWith(key));
        return starts.length === 1 ? starts[0] : undefined;
    };
};

type Point = { book: Book; chapter?: number; verse?: number };

// a book name, then maybe a chapter, then maybe a verse
const pointPattern = /^(.*?[a-z].*?)[\s.]*(\d+)?(?:[.:](\d+))?$/i;

const readPoint = (
    s: string,
    find: (name: string) => Book | undefined,
): Point | undefined => {
    const m = pointPattern.exec(s.trim());
    const book = m?.[1] ? find(m[1]) : undefined;
    if (!m || !book) return undefined;
    // a book of one chapter counts its verses straight off: 'Obad 2', 'Jude 3'
    if (book.chapters.length === 1 && m[2] && !m[3])
        return { book, chapter: 1, verse: Number(m[2]) };
    return {
        book,
        chapter: m[2] ? Number(m[2]) : undefined,
        verse: m[3] ? Number(m[3]) : undefined,
    };
};

/** the first verse a point means, or undefined if it isn't in the book */
const first = ({
    book,
    chapter = 1,
    verse: v = 1,
}: Point): Verse | undefined => {
    const count = book.chapters[chapter - 1];
    return count && v <= count ? verse(book.order, chapter, v) : undefined;
};

/** the last verse a point means: a whole book or chapter runs to its end */
const last = ({ book, chapter, verse: v }: Point): Verse | undefined => {
    const ch = chapter ?? book.chapters.length;
    const count = book.chapters[ch - 1];
    if (!count) return undefined;
    const end = v ?? count;
    return end <= count ? verse(book.order, ch, end) : undefined;
};

/** a reference read into a run of verses, or undefined if it isn't one */
export const parseRef = (
    ref: string,
    find: (name: string) => Book | undefined,
): Span | undefined => {
    const [head = '', tail, extra] = ref.split(/\s*[-–]\s*/);
    if (extra !== undefined) return undefined;
    const start = readPoint(head, find);
    if (!start) return undefined;
    let end: Point | undefined = start;
    if (tail !== undefined) {
        const nums = /^(\d+)(?:[.:](\d+))?$/.exec(tail);
        if (!nums) end = readPoint(tail, find);
        else if (nums[2])
            end = {
                book: start.book,
                chapter: Number(nums[1]),
                verse: Number(nums[2]),
            };
        // a bare number is a verse when the start named one, else a chapter
        else if (start.verse !== undefined)
            end = { ...start, verse: Number(nums[1]) };
        else end = { book: start.book, chapter: Number(nums[1]) };
    }
    const a = first(start);
    const b = end && last(end);
    return a !== undefined && b !== undefined && a <= b ? [a, b] : undefined;
};
