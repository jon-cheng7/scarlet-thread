// Downloads the sources into data/raw/: Theographic at a pinned commit, the BSB text, the BSB
// in USFM for its headings, and Natural Earth and OpenBible.info's regions for the maps
// Files already there are kept; pass --fresh to fetch them again

import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { regionFiles } from './regions.ts';

/** the Theographic commit the build is checked against; moved on purpose, never left floating */
const commit = '4886c5adb73e2237463cc35d3e97cb4a8614fabd';
const theographic = `https://raw.githubusercontent.com/robertrouse/theographic-bible-metadata/${commit}/json`;

const lexicons =
    'https://raw.githubusercontent.com/STEPBible/STEPBible-Data/master/Lexicons';

const files: [url: string, path: string][] = [
    ...['books', 'events', 'people', 'places', 'verses'].map(
        (name): [string, string] => [
            `${theographic}/${name}.json`,
            `data/raw/theographic/${name}.json`,
        ],
    ),
    ['https://bereanbible.com/bsb.txt', 'data/raw/bsb.txt'],
    // Natural Earth's coasts, lakes and rivers, for the maps
    ...['land', 'lakes', 'rivers_lake_centerlines'].map(
        (name): [string, string] => [
            `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_${name}.geojson`,
            `data/raw/naturalearth/${name}.geojson`,
        ],
    ),
    // OpenBible.info's regions, for the maps
    ...regionFiles,
    // the STEPBible brief lexicons, for what each Hebrew and Greek word means
    ...(['Hebrew', 'Greek'] as const).map((tongue): [string, string] => [
        `${lexicons}/TBES${tongue[0]}%20-%20Translators%20Brief%20lexicon%20of%20Extended%20Strongs%20for%20${tongue}%20-%20STEPBible.org%20CC%20BY.txt`,
        `data/raw/stepbible/tbes${tongue[0]!.toLowerCase()}.txt`,
    ]),
];

const fresh = process.argv.includes('--fresh');

const exists = (path: string): Promise<boolean> =>
    access(path).then(
        () => true,
        () => false,
    );

for (const [url, path] of files) {
    if (!fresh && (await exists(path))) continue;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, Buffer.from(await res.arrayBuffer()));
    console.log(`fetched ${path}`);
}

/** the files in a zip by name, read from its central directory: stored or deflated */
const unzip = (zip: Buffer): Map<string, Buffer> => {
    const files = new Map<string, Buffer>();
    // the end record, found from the back
    let end = zip.length - 22;
    while (end > 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
    const count = zip.readUInt16LE(end + 10);
    let at = zip.readUInt32LE(end + 16);
    for (let i = 0; i < count; i++) {
        const method = zip.readUInt16LE(at + 10);
        const size = zip.readUInt32LE(at + 20);
        const named = zip.readUInt16LE(at + 28);
        const extra = zip.readUInt16LE(at + 30);
        const note = zip.readUInt16LE(at + 32);
        const local = zip.readUInt32LE(at + 42);
        const name = zip.toString('utf8', at + 46, at + 46 + named);
        const start =
            local +
            30 +
            zip.readUInt16LE(local + 26) +
            zip.readUInt16LE(local + 28);
        const data = zip.subarray(start, start + size);
        files.set(name, method === 8 ? inflateRawSync(data) : data);
        at += 46 + named + extra + note;
    }
    return files;
};

const usfm = 'data/raw/bsb-usfm';
if (fresh || !(await exists(usfm))) {
    const url = 'https://bereanbible.com/bsb_usfm.zip';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    await mkdir(usfm, { recursive: true });
    for (const [name, data] of unzip(Buffer.from(await res.arrayBuffer())))
        if (name.endsWith('.usfm'))
            await writeFile(`${usfm}/${name.split('/').pop()}`, data);
    console.log(`fetched ${usfm}/`);
}

const entities: Record<string, string> = {
    lt: '<',
    gt: '>',
    amp: '&',
    quot: '"',
    apos: "'",
};
/** xml's text with its escapes undone */
const unescape = (s: string): string =>
    s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, name: string) =>
        name[0] === '#'
            ? String.fromCodePoint(
                  name[1] === 'x' || name[1] === 'X'
                      ? parseInt(name.slice(2), 16)
                      : Number(name.slice(1)),
              )
            : (entities[name] ?? all),
    );

// the BSB interlinear, boiled down once from its spreadsheet to the columns used: the verse,
// the language, the word, how it's said, its grammar, its Strong's number, and its English
const words = 'data/raw/bsb-words.tsv';
if (fresh || !(await exists(words))) {
    const url = 'https://bereanbible.com/bsb_tables.xlsx';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    const book = unzip(Buffer.from(await res.arrayBuffer()));
    const strings = [
        ...(book.get('xl/sharedStrings.xml')?.toString('utf8') ?? '').matchAll(
            /<si>([\s\S]*?)<\/si>/g,
        ),
    ].map((m) => unescape((m[1] ?? '').replace(/<[^>]+>/g, '')));
    // the interlinear is the one big sheet
    const sheet = [...book.entries()]
        .filter(([name]) => name.startsWith('xl/worksheets/'))
        .sort((a, b) => b[1].length - a[1].length)[0]?.[1];
    if (!sheet) throw new Error(`${url}: no interlinear sheet`);
    const cell = /<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    const lines: string[] = [];
    let verse = '';
    let at = 0;
    for (let end = sheet.indexOf('</row>'); end >= 0;) {
        const row = new Map<string, string>();
        for (const [, col = '', attrs = '', inner = ''] of sheet
            .toString('utf8', at, end)
            .matchAll(cell)) {
            const v = /<v>([\s\S]*?)<\/v>|<t[^>]*>([\s\S]*?)<\/t>/.exec(inner);
            const raw = v?.[1] ?? v?.[2] ?? '';
            row.set(
                col,
                attrs.includes('t="s"') && v?.[1] !== undefined
                    ? (strings[Number(raw)] ?? '')
                    : unescape(raw),
            );
        }
        at = end + 6;
        end = sheet.indexOf('</row>', at);
        const named = row.get('M')?.trim();
        // the first row names the columns
        if (named === 'VerseId') continue;
        if (named) verse = named;
        const original = row.get('F')?.trim() ?? '';
        if (!verse || !original) continue;
        lines.push(
            [
                verse,
                row.get('E') ?? '',
                original,
                row.get('H') ?? '',
                row.get('J') ?? '',
                row.get('K') || row.get('L') || '',
                row.get('S') ?? '',
            ]
                .map((f) => f.replace(/\s+/g, ' ').trim())
                .join('\t'),
        );
    }
    await writeFile(words, lines.join('\n') + '\n');
    console.log(`fetched ${words}`);
}
