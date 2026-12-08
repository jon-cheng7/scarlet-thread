// Builds public/words/ from the BSB interlinear: each chapter's Hebrew, Aramaic or Greek words, each
// tied to the stretch of the verse's English it becomes. Skipped while it's newer than its sources

import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import type { Book, Meaning, Word } from '../src/shared/data.ts';

const out = 'public/words';
const sources = [
    'data/raw/bsb-words.tsv',
    'data/raw/bsb.txt',
    'data/raw/stepbible/tbesh.txt',
    'data/raw/stepbible/tbesg.txt',
    'scripts/build-words.ts',
];
const done = `${out}/built`;

const mtime = (path: string): Promise<number> =>
    stat(path).then(
        (s) => s.mtimeMs,
        () => 0,
    );
const built = await mtime(done);
if (built && (await Promise.all(sources.map(mtime))).every((t) => t < built))
    process.exit(0);

const [table, bsb, booksJson] = await Promise.all([
    readFile('data/raw/bsb-words.tsv', 'utf8'),
    readFile('data/raw/bsb.txt', 'utf8'),
    readFile('public/data/books.json', 'utf8'),
]);
const books = JSON.parse(booksJson) as Book[];

// the BSB's own book names, in order, and each verse's text
const names: string[] = [];
const text = new Map<string, string>();
for (const line of bsb.split(/\r?\n/)) {
    const m = /^(.+) (\d+:\d+)\t(.*)$/.exec(line);
    if (!m) continue;
    const [, name = '', at = '', words = ''] = m;
    if (names[names.length - 1] !== name) names.push(name);
    text.set(`${name} ${at}`, words.trim());
}
const osisOf = new Map(
    names.map((n, i) => [n, books.find((b) => b.order === i + 1)?.osis]),
);

/** a verse's words with where each starts and ends */
type Token = { word: string; from: number; to: number };
const tokens = (s: string): Token[] =>
    [...s.matchAll(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)].map((m) => ({
        word: m[0].replace(/'/g, '’'),
        from: m.index,
        to: m.index + m[0].length,
    }));

/** how far ahead a word's English is looked for, past English no word gives */
const reach = 8;
const language: Record<string, Word[5]> = {
    Hebrew: 'H',
    Aramaic: 'A',
    Greek: 'G',
};

// rows grouped by verse, in the English's order
const rows = new Map<string, string[][]>();
for (const line of table.split('\n')) {
    if (!line) continue;
    const row = line.split('\t');
    const verse = row[0] ?? '';
    const list = rows.get(verse) ?? [];
    rows.set(verse, list);
    list.push(row);
}

/** each book's chapters, each a map of verse number to its words */
const chapters = new Map<string, Map<number, Record<number, Word[]>>>();
let lined = 0;
let missed = 0;
for (const [verse, list] of rows) {
    const m = /^(.+) (\d+):(\d+)$/.exec(verse);
    const osis = m && osisOf.get(m[1] ?? '');
    const plain = text.get(verse);
    if (!m || !osis || plain === undefined) continue;
    const said = tokens(plain);
    const words: Word[] = [];
    let at = 0;
    let whole = true;
    for (const [
        ,
        lang = '',
        original = '',
        sound = '',
        grammar = '',
        strong = '',
        english = '',
    ] of list) {
        // supplied words keep their place; markers for no English give none
        const wanted = tokens(
            english
                .replace(/[[\]]/g, '')
                .replace(/\bvvv\b|\. \. \./g, ' ')
                .replace(/(^|\s)-(?=\s|$)/g, ' '),
        ).map((t) => t.word);
        let from = -1;
        let to = -1;
        if (!wanted.length) {
            from = to = said[at]?.from ?? plain.length;
        } else {
            for (let j = at; j < Math.min(said.length, at + reach); j++)
                if (wanted.every((w, k) => said[j + k]?.word === w)) {
                    from = said[j]!.from;
                    to = said[j + wanted.length - 1]!.to;
                    at = j + wanted.length;
                    break;
                }
            if (from < 0) whole = false;
        }
        const code = language[lang] ?? 'H';
        const prefix = code === 'G' ? 'G' : 'H';
        words.push([
            from,
            to,
            original,
            sound,
            grammar,
            code,
            strong ? prefix + strong : '',
        ]);
    }
    if (whole) lined++;
    else missed++;
    const book =
        chapters.get(osis) ?? new Map<number, Record<number, Word[]>>();
    chapters.set(osis, book);
    const ch = Number(m[2]);
    const verses = book.get(ch) ?? {};
    book.set(ch, verses);
    verses[Number(m[3])] = words;
}

await rm(out, { recursive: true, force: true });
for (const [osis, book] of chapters) {
    await mkdir(`${out}/${osis}`, { recursive: true });
    await Promise.all(
        [...book].map(([ch, verses]) =>
            writeFile(`${out}/${osis}/${ch}.json`, JSON.stringify(verses)),
        ),
    );
}
// what each word means, from the STEPBible brief lexicons: Tyndale's short meaning for every word,
// and for Greek the fuller Abbott-Smith definition too. The Hebrew definitions are left out: they're
// abridged BDB from Online Bible, whose permission they need
/** a definition's html as plain lines */
const plain = (html: string): string =>
    html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/_{2,}/g, '')
        .replace(/&nbsp;/g, ' ')
        .split('\n')
        .map((l) => l.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');
const meanings = new Map<string, Record<string, Meaning>>();
for (const [file, full] of [
    ['data/raw/stepbible/tbesh.txt', false],
    ['data/raw/stepbible/tbesg.txt', true],
] as const) {
    for (const line of (await readFile(file, 'utf8')).split(/\r?\n/)) {
        const [strong = '', , , , , , gloss = '', definition = ''] =
            line.split('\t');
        const m = /^([HG])(\d+)$/.exec(strong);
        if (!m || !gloss.trim()) continue;
        const key = `${m[1]}${Number(m[2])}`;
        const bucket = `${m[1]}${Math.floor(Number(m[2]) / 100)}`;
        const list = meanings.get(bucket) ?? {};
        meanings.set(bucket, list);
        // the first entry for a number is its main sense
        if (list[key]) continue;
        list[key] = full ? [gloss.trim(), plain(definition)] : [gloss.trim()];
    }
}
await mkdir(`${out}/meanings`, { recursive: true });
await Promise.all(
    [...meanings].map(([bucket, list]) =>
        writeFile(`${out}/meanings/${bucket}.json`, JSON.stringify(list)),
    ),
);

await writeFile(done, '');
console.log(`words: ${lined} verses lined up word for word, ${missed} in part`);
