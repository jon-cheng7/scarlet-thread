// Builds public/data/ from the downloads in data/raw/ and the hand-written files in data/mine/, data/history/ and data/church/.
// Fails loudly on anything hand-written that doesn't line up; dataset glitches are counted and skipped

import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type {
    BookText,
    Heading,
    Book,
    Branch,
    Card,
    Choice,
    DateSpec,
    Event,
    ExtraBook,
    Lens,
    Land,
    LensRange,
    MineEvent,
    MinePerson,
    MineThread,
    Path,
    Override,
    Person,
    Place,
    Question,
    Span,
    TagView,
    Thread,
    Source,
    ThreadKind,
    Verse,
    When,
    Year,
    Spot,
} from '../src/shared/data.ts';
import { agreements, historicities } from '../src/shared/data.ts';
import { defaults, under, type Unsettled } from '../src/shared/dating.ts';
import { land } from './land.ts';
import { regions } from './regions.ts';
import { bookFinder, loose, parseRef } from '../src/shared/refs.ts';
import { sketches, type Mend } from './sketches.ts';

const out = 'public/data';

type Row<F> = { id: string; fields: F };
type Links = string[] | undefined;

type TBook = {
    osisName: string;
    bookName: string;
    shortName: string;
    bookOrder: number;
    testament: string;
    bookDiv: string;
};
type TEvent = {
    title: string;
    eventID: number;
    startDate: string;
    duration?: string;
    verses?: Links;
    participants?: Links;
    locations?: Links;
    partOf?: Links;
    rangeFlag?: boolean;
    notes?: string;
};
type TPerson = {
    personID: number;
    name: string;
    gender?: string;
    displayTitle?: string;
    birthYear?: string;
    deathYear?: string;
    minYear?: number;
    maxYear?: number;
    verseCount?: number;
    verses?: Links;
    father?: Links;
    mother?: Links;
    partners?: Links;
};
type TPlace = {
    placeID: number;
    kjvName?: string;
    displayTitle?: string;
    latitude?: string;
    longitude?: string;
    featureType?: string;
    canonicalPlace?: Links;
    verseCount?: number;
};
type TVerse = { osisRef: string; verseID: string };

const readJson = async <T>(path: string): Promise<T> =>
    JSON.parse(await readFile(path, 'utf8')) as T;

/** a hand-written list, or empty when the file isn't there yet */
const readOwn = async <T>(path: string): Promise<T[]> =>
    readJson<T[]>(path).catch((e: NodeJS.ErrnoException) => {
        if (e.code === 'ENOENT') return [];
        throw e;
    });

const problems: string[] = [];
const fail = (msg: string): void => void problems.push(msg);
const skipped = new Map<string, number>();
const skip = (what: string): void =>
    void skipped.set(what, (skipped.get(what) ?? 0) + 1);

const theo = 'data/raw/theographic';
const [tBooks, tEvents, tPeople, tPlaces, tVerses, bsb] = await Promise.all([
    readJson<Row<TBook>[]>(`${theo}/books.json`),
    readJson<Row<TEvent>[]>(`${theo}/events.json`),
    readJson<Row<TPerson>[]>(`${theo}/people.json`),
    readJson<Row<TPlace>[]>(`${theo}/places.json`),
    readJson<Row<TVerse>[]>(`${theo}/verses.json`),
    readFile('data/raw/bsb.txt', 'utf8'),
]);

// the text: 'Genesis 1:1<tab>In the beginning…', after a few lines of heading
const text = new Map<string, string[][]>();
for (const line of bsb.split(/\r?\n/)) {
    const m = /^(.+) (\d+):(\d+)\t(.*)$/.exec(line);
    if (!m) continue;
    const [, name = '', ch, v, words = ''] = m;
    const chapters = text.get(name) ?? [];
    text.set(name, chapters);
    const verses = (chapters[Number(ch) - 1] ??= []);
    if (verses.length !== Number(v) - 1)
        fail(`BSB: ${name} ${ch}:${v} is out of order`);
    verses.push(words.trim());
}

// the headings, from the BSB in USFM: each set above the next verse after it
/** the USFM's book codes, in the order of the books */
const codes =
    'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(
        ' ',
    );
const levels: Record<string, Heading['level']> = { ms: 0, s1: 1, s2: 2 };
const heads = new Map<number, Heading[]>();
for (const [i, code] of codes.entries()) {
    const found: Heading[] = [];
    heads.set(i + 1, found);
    const usfm = await readFile(`data/raw/bsb-usfm/${code}.usfm`, 'utf8').catch(
        () => undefined,
    );
    if (usfm === undefined) {
        fail(`BSB: no USFM for ${code}; run pnpm fetch`);
        continue;
    }
    let chapter = 0;
    let waiting: Omit<Heading, 'chapter' | 'verse'>[] = [];
    for (const line of usfm.split(/\r?\n/)) {
        const mark = /^\\(\w+)\s*(.*)$/.exec(line);
        if (!mark) continue;
        const [, tag = '', rest = ''] = mark;
        if (tag === 'c') chapter = Number(rest);
        const level = levels[tag];
        if (level !== undefined) waiting.push({ level, text: rest.trim() });
        const v = /\\v (\d+)/.exec(line);
        if (v && waiting.length) {
            for (const h of waiting)
                found.push({ chapter, verse: Number(v[1]), ...h });
            waiting = [];
        }
    }
}

const textNames = [...text.keys()];
const books: Book[] = tBooks
    .map((r) => r.fields)
    .sort((a, b) => a.bookOrder - b.bookOrder)
    .map((b): Book => {
        // the BSB names books as Theographic does, bar the odd one like 'Psalm'
        const named = textNames[b.bookOrder - 1] ?? '';
        const chapters = text.get(named) ?? [];
        if (!chapters.length) fail(`BSB: no text for ${b.bookName}`);
        return {
            osis: b.osisName,
            name: b.bookName,
            short: b.shortName,
            order: b.bookOrder,
            testament: b.testament.startsWith('Old') ? 'old' : 'new',
            division: b.bookDiv,
            chapters: chapters.map((c) => c.length),
            aliases: named && named !== b.bookName ? [named] : [],
        };
    });
const findBook = bookFinder(books);

// every verse in reading order, to tell when two verses follow on
const order = new Map<Verse, number>();
for (const b of books)
    b.chapters.forEach((count, c) => {
        for (let v = 1; v <= count; v++)
            order.set(b.order * 1_000_000 + (c + 1) * 1_000 + v, order.size);
    });

const verseByRow = new Map<string, Verse>();
for (const r of tVerses) {
    const v = Number(r.fields.verseID);
    if (!order.has(v))
        fail(`Theographic verse ${r.fields.osisRef} isn't in the BSB`);
    verseByRow.set(r.id, v);
}
if (verseByRow.size !== order.size)
    fail(`Theographic has ${verseByRow.size} verses, the BSB ${order.size}`);

/** verses gathered into runs that follow on in reading order */
const runs = (verses: Verse[]): Span[] => {
    const sorted = [...new Set(verses)].sort((a, b) => a - b);
    const spans: Span[] = [];
    for (const v of sorted) {
        const prev = spans.at(-1);
        if (prev && order.get(v) === (order.get(prev[1]) ?? -2) + 1)
            prev[1] = v;
        else spans.push([v, v]);
    }
    return spans;
};

const rowVerses = (links: Links): Span[] =>
    runs(
        (links ?? []).flatMap((id) => {
            const v = verseByRow.get(id);
            if (v === undefined) skip('links to missing verses');
            return v === undefined ? [] : [v];
        }),
    );

const refVerses = (refs: string[] | undefined, where: string): Span[] =>
    (refs ?? []).flatMap((ref) => {
        const span = parseRef(ref, findBook);
        if (!span) fail(`${where}: can't read the verse ref '${ref}'`);
        return span ? [span] : [];
    });

// our own ids: kept in data/ids.json once given, so they never shift when the dataset changes
type Kind = 'people' | 'places' | 'events';
const idsPath = 'data/ids.json';
type Ids = Record<Kind, Record<string, string>>;
const ids = await readJson<Ids>(idsPath).catch((): Ids => ({
    people: {},
    places: {},
    events: {},
}));
const taken = new Set(Object.values(ids).flatMap((m) => Object.values(m)));

const slug = (s: string): string =>
    s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

/** our id for a dataset row: the one it already has, else the first free of the choices */
const claim = (kind: Kind, row: string, choices: string[]): string => {
    const had = ids[kind][row];
    if (had) return had;
    const id =
        choices.map(slug).find((c) => c && !taken.has(c)) ??
        `${kind}-${row.toLowerCase()}`;
    taken.add(id);
    ids[kind][row] = id;
    return id;
};

const counts = <T>(items: T[], key: (t: T) => string): Map<string, number> => {
    const m = new Map<string, number>();
    for (const t of items) m.set(key(t), (m.get(key(t)) ?? 0) + 1);
    return m;
};

// people first and the most mentioned first, so the best known get the plainest ids
const peopleRows = [...tPeople].sort(
    (a, b) => (b.fields.verseCount ?? 0) - (a.fields.verseCount ?? 0),
);
const nameCount = counts(peopleRows, (r) => r.fields.name);
for (const { id, fields: p } of peopleRows)
    claim('people', id, [
        nameCount.get(p.name) === 1 ? p.name : '',
        // a display title that's just the name again doesn't tell them apart
        p.displayTitle && slug(p.displayTitle) !== slug(p.name)
            ? p.displayTitle
            : '',
        `${p.name}-${p.personID}`,
    ]);

const placeName = (p: TPlace): string =>
    p.kjvName ?? p.displayTitle ?? `place ${p.placeID}`;
// unlike people, the most mentioned place of a name gets it plain: 'egypt', 'jerusalem'
const placeRows = [...tPlaces].sort(
    (a, b) => (b.fields.verseCount ?? 0) - (a.fields.verseCount ?? 0),
);
for (const { id, fields: p } of placeRows)
    claim('places', id, [
        placeName(p),
        p.displayTitle && slug(p.displayTitle) !== slug(placeName(p))
            ? p.displayTitle
            : '',
        `${placeName(p)}-${p.placeID}`,
    ]);

for (const { id, fields: e } of tEvents)
    claim('events', id, [e.title, `${e.title}-${e.eventID}`]);

/** our id for a link to another row, or nothing when the row is gone */
const link = (kind: Kind, links: Links): string[] =>
    (links ?? []).flatMap((row) => {
        const id = ids[kind][row];
        if (!id) skip(`links to missing ${kind}`);
        return id ? [id] : [];
    });

const one = (kind: Kind, links: Links): string | undefined =>
    link(kind, links)[0];

/** years from a duration like '40Y', '7Y6M' or '3M10D' */
const years = (duration: string | undefined): number => {
    let total = 0;
    for (const [, n, unit] of (duration ?? '').matchAll(
        /(\d+(?:\.\d+)?)([YMWD])/g,
    ))
        total +=
            Number(n) /
            { Y: 1, M: 12, W: 52, D: 365 }[unit as 'Y' | 'M' | 'W' | 'D'];
    return total;
};

/** a year field, which Theographic keeps as a string */
const yearOf = (s: string | undefined): Year | undefined =>
    s === undefined || s === '' ? undefined : parseInt(s, 10);

const events: Event[] = tEvents.map(({ id, fields: e }): Event => {
    const at = parseInt(e.startDate, 10);
    const length = Math.round(years(e.duration));
    const when: When = { at };
    if (length >= 1) when.until = at + length;
    if (e.rangeFlag) when.rough = true;
    if (e.startDate.length > 6) when.day = e.startDate.slice(5);
    const verses = rowVerses(e.verses);
    const partOf = one('events', e.partOf);
    return {
        id: ids.events[id]!,
        source: 'theographic',
        title: e.title,
        when,
        verses,
        people: link('people', e.participants),
        places: link('places', e.locations),
        partOf,
        // a first guess, put right with overrides: big stories up front, their parts close in
        rank: partOf
            ? 3
            : verses.reduce(
                    (n, [a, b]) => n + 1 + (order.get(b)! - order.get(a)!),
                    0,
                ) >= 30
              ? 1
              : 2,
        note: e.notes,
    };
});

/** the verses that name each person, kept apart since only a card needs them */
const mentions: Record<string, Span[]> = {};

const people: Person[] = tPeople.map(({ id: row, fields: p }): Person => {
    const id = ids.people[row]!;
    const born = yearOf(p.birthYear);
    const died = yearOf(p.deathYear);
    const named = p.verseCount ?? 0;
    mentions[id] = rowVerses(p.verses);
    return {
        id,
        source: 'theographic',
        name: p.displayTitle ?? p.name,
        born: born === undefined ? undefined : { at: born },
        died: died === undefined ? undefined : { at: died },
        seen:
            p.minYear !== undefined && p.maxYear !== undefined
                ? [p.minYear, p.maxYear]
                : undefined,
        father: one('people', p.father),
        mother: one('people', p.mother),
        partners: link('people', p.partners),
        rank: named >= 100 ? 1 : named >= 20 ? 2 : 3,
    };
});

const coord = (s: string | undefined): number | undefined => {
    const n = s ? Number(s) : NaN;
    return Number.isFinite(n) ? n : undefined;
};

const places: Place[] = tPlaces.map(({ id, fields: p }): Place => ({
    id: ids.places[id]!,
    source: 'theographic',
    name: p.displayTitle ?? placeName(p),
    lat: coord(p.latitude),
    lon: coord(p.longitude),
    kind: p.featureType,
    canonical: one('places', p.canonicalPlace),
}));

// the hand-written sources: the owner's own entries, and The Ancient World beside them
const dirs: Record<Exclude<Source, 'theographic'>, string> = {
    mine: 'data/mine',
    history: 'data/history',
    church: 'data/church',
};
const [
    mineEvents,
    historyEvents,
    churchEvents,
    minePeople,
    mineThreads,
    overrides,
] = await Promise.all([
    readOwn<MineEvent>('data/mine/events.json'),
    readOwn<MineEvent>('data/history/events.json'),
    readOwn<MineEvent>('data/church/events.json'),
    readOwn<MinePerson>('data/mine/people.json'),
    readOwn<MineThread>('data/mine/threads.json'),
    readOwn<Override>('data/mine/overrides.json'),
]);
const questions = await readOwn<Question>('data/mine/dating.json');
const branches = (
    await readOwn<Omit<Branch, 'source'>>('data/mine/branches.json')
).map((b): Branch => ({ ...b, source: 'mine' }));
const tagViews = await readOwn<TagView>('data/mine/tags.json');

/** sources kept off the timeline for now, while the owner places dates by hand */
const shelved = new Set<Source>(['theographic']);
// while dataset events are shelved, own entries may take their ids: 'birth-of-isaac'
const free = new Set(
    shelved.has('theographic') ? Object.values(ids.events) : [],
);

const ownIds = new Set<string>();
const own = (id: unknown, where: string): void => {
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id))
        fail(
            `${where}: the id '${String(id)}' should be lowercase words joined by '-'`,
        );
    else if ((taken.has(id) && !free.has(id)) || ownIds.has(id))
        fail(`${where}: the id '${id}' is already used`);
    else ownIds.add(id);
};

// each question's first answer is the default, whose dates sit in each event's `when`
for (const q of questions) {
    const where = `data/mine/dating.json '${q.id}'`;
    if (!/^[a-z0-9-]+$/.test(q.id) || !q.answers.length)
        fail(`${where}: needs a lowercase id and at least one answer`);
    if (new Set(q.answers.map((a) => a.id)).size !== q.answers.length)
        fail(`${where}: two answers share an id`);
    for (const a of q.answers) {
        if (a.year && typeof a.year.at !== 'number')
            fail(`${where} '${a.id}': its year needs a year in at`);
        if (a.start && !mineEvents.some((e) => e.id === a.start))
            fail(
                `${where} '${a.id}': no entry '${a.start}' to start time with`,
            );
    }
}

/** the fields written as prose, where verses are linked */
const prose = [
    'description',
    'basis',
    'significance',
    'thread',
    'messianic',
    'evidence',
    'note',
] as const;

for (const [source, list] of [
    ['mine', mineEvents],
    ['history', historyEvents],
    ['church', churchEvents],
] as const)
    for (const e of list) {
        const where = `${dirs[source]}/events.json '${e.id}'`;
        own(e.id, where);
        // every verse in the prose names its book, so the panel can link it
        for (const field of prose) {
            const text = e[field]?.replace(/\[[^\]]*\]\([^)]*\)/g, '');
            for (const bare of text ? loose(text, findBook) : [])
                fail(
                    `${where}: '${bare}' in its ${field} needs its book, like 'Gen ${bare}'`,
                );
        }
        if (questions.some((q) => q.id === e.id))
            fail(`${where}: a dating question has the same id`);
        const dated = (w: DateSpec | undefined, label: string): void => {
            if (!w) return;
            if ((typeof w.at === 'number') === (typeof w.from === 'string'))
                fail(
                    `${where}: ${label} needs a year in at, or a from, not both`,
                );
            if (
                w.month !== undefined &&
                !(Number.isInteger(w.month) && w.month >= 1 && w.month <= 12)
            )
                fail(`${where}: ${label} has a month that isn't 1 to 12`);
        };
        dated(e.when, 'when');
        for (const [key, w] of Object.entries(e.dates ?? {})) {
            const [q, a] = key.split('/');
            if (
                !questions
                    .find((x) => x.id === q)
                    ?.answers.some((x) => x.id === a)
            )
                fail(
                    `${where}: no question and answer '${key}' in data/mine/dating.json`,
                );
            dated(w, `dates.${key}`);
        }
        if (e.hides && !e.collection && !list.some((x) => x.partOf === e.id))
            fail(`${where}: hides, but isn't a collection`);
        // one with only a `near` is never dated, and always hovers there
        if (
            !e.when &&
            !Object.keys(e.dates ?? {}).length &&
            e.near === undefined &&
            !list.some((x) => x.partOf === e.id)
        )
            fail(
                `${where}: needs a date, in when or under an answer in dates, a near to hover at, or parts to take one from`,
            );
        events.push({
            ...e,
            source,
            verses: refVerses(e.verses, where),
            people: e.people ?? [],
            places: e.places ?? [],
            rank: e.rank ?? 2,
            // one others name in partOf is a collection, whether or not it says so
            collection:
                e.collection ||
                list.some((x) => x.partOf === e.id) ||
                undefined,
        });
    }

for (const { verses, ...p } of minePeople) {
    const where = `data/mine/people.json '${p.id}'`;
    own(p.id, where);
    mentions[p.id] = refVerses(verses, where);
    people.push({
        ...p,
        source: 'mine',
        partners: p.partners ?? [],
        rank: p.rank ?? 2,
    });
}

const byId = new Map<string, Event | Person | Place>();
for (const item of [...events, ...people, ...places]) byId.set(item.id, item);

for (const b of branches) {
    const where = `data/mine/branches.json '${b.id}'`;
    own(b.id, where);
    if (!b.title) fail(`${where}: needs a title`);
    for (const end of [b.from, b.until])
        if (
            typeof end === 'string' &&
            !events.some((e) => e.id === end && e.source === b.source)
        )
            fail(`${where}: no entry '${end}' to take an end from`);
    if (
        b.from === undefined &&
        !events.some((e) => e.branch === b.id && e.source === b.source)
    )
        fail(`${where}: needs a from, or entries to run from`);
}
for (const e of events) {
    if (e.source === 'theographic') continue;
    const where = `${dirs[e.source]}/events.json '${e.id}'`;
    for (const id of [
        ...e.people,
        ...e.places,
        ...(e.partOf ? [e.partOf] : []),
    ])
        if (!byId.has(id)) fail(`${where}: nothing has the id '${id}'`);
}
for (const p of people) {
    if (p.source !== 'mine') continue;
    for (const id of [p.father, p.mother, ...p.partners])
        if (id && !byId.has(id))
            fail(`data/mine/people.json '${p.id}': nothing has the id '${id}'`);
}

// only the 'mine' set is built in for now; other sets are alternate chronologies, for later
let overridden = 0;
for (const o of overrides) {
    const where = `data/mine/overrides.json '${o.target}'`;
    if (o.set !== 'mine') continue;
    // an own entry may share a shelved dataset event's id, so look among the dataset's own
    const target = [...events, ...people].find(
        (x) => x.id === o.target && x.source === 'theographic',
    );
    if (!target) {
        fail(`${where}: no dataset event or person has that id`);
        continue;
    }
    const was: Record<string, unknown> = { ...target.was };
    for (const [key, value] of Object.entries(o.changes)) {
        // a person's verses live in the mentions, not on the person
        if (key === 'verses' && !('when' in target)) {
            if (!(key in was)) was[key] = mentions[target.id];
            mentions[target.id] = refVerses(value as string[], where);
            continue;
        }
        if (!(key in was)) was[key] = (target as Record<string, unknown>)[key];
        (target as Record<string, unknown>)[key] =
            key === 'verses' ? refVerses(value as string[], where) : value;
    }
    target.was = was;
    overridden++;
}

const kinds: ThreadKind[] = [
    'type',
    'fulfilment',
    'quotation',
    'echo',
    'contrast',
    'other',
];
const threads: Thread[] = mineThreads.map((t): Thread => {
    const where = `data/mine/threads.json '${t.id}'`;
    own(t.id, where);
    if (!kinds.includes(t.kind))
        fail(`${where}: the kind should be one of ${kinds.join(', ')}`);
    for (const end of [t.from, t.to])
        if (!byId.has(end) && !parseRef(end, findBook))
            fail(`${where}: '${end}' is neither an id nor a verse ref`);
    // a covenant's arc runs from an entry, to an entry or, still to come, to a passage
    if (t.covenant !== undefined) {
        if (!byId.has(t.from))
            fail(`${where}: a covenant's arc starts at an entry`);
        if (t.yet === byId.has(t.to))
            fail(
                `${where}: a covenant's arc ends at an entry, or at a passage if it's yet to come`,
            );
    }
    return {
        ...t,
        source: 'mine',
        verses: t.verses && refVerses(t.verses, where),
    };
});

const extraBooks = await readOwn<ExtraBook>('data/mine/extra-books.json');
for (const b of extraBooks) {
    const where = `data/mine/extra-books.json '${b.id}'`;
    for (const x of [b.after, b.with])
        if (x !== undefined && !books.some((y) => y.osis === x))
            fail(`${where}: no book '${x}'`);
    if (!(b.first >= 1 && b.first <= b.last))
        fail(`${where}: its chapters run backwards`);
}
const paths = await readOwn<Path>('data/mine/paths.json');
for (const p of paths) {
    const where = `data/mine/paths.json '${p.id}'`;
    own(p.id, where);
    if (!p.about) fail(`${where}: needs an 'about'`);
    if (p.stops.length < 2) fail(`${where}: needs at least two stops`);
    const been = new Set<string>();
    for (const s of p.stops) {
        if (!events.some((e) => e.id === s.at && !shelved.has(e.source)))
            fail(`${where}: no entry '${s.at}' to stop at`);
        if (been.has(s.at)) fail(`${where}: stops at '${s.at}' twice`);
        if (!s.says) fail(`${where}: '${s.at}' needs something to say`);
        been.add(s.at);
    }
}

const cards = await readOwn<Card>('data/mine/cards.json');
const carded = new Set<string>();
for (const c of cards) {
    const where = `data/mine/cards.json '${c.id}'`;
    if (![...people, ...places].some((x) => x.id === c.id))
        fail(`${where}: no person or place has that id`);
    if (carded.has(c.id)) fail(`${where}: has two cards`);
    carded.add(c.id);
    if (!c.title || !c.is || !c.about)
        fail(`${where}: needs a title, an 'is' and an 'about'`);
    if (!c.names?.length && !c.tagged?.length)
        fail(`${where}: needs a name to find it by`);
    for (const e of c.events ?? [])
        if (!events.some((x) => x.id === e)) fail(`${where}: no entry '${e}'`);
    for (const bare of loose(c.about, findBook))
        fail(`${where}: '${bare}' needs its book, like 'Gen ${bare}'`);
}

const lenses: Lens<number>[] = [];
const lensFiles = async (
    source: keyof typeof dirs,
): Promise<[keyof typeof dirs, string][]> =>
    (await readdir(`${dirs[source]}/lenses`).catch(() => []))
        .filter((f) => f.endsWith('.json'))
        .map((f) => [source, `${dirs[source]}/lenses/${f}`]);
for (const [source, where] of [
    ...(await lensFiles('history')),
    ...(await lensFiles('mine')),
]) {
    const lens = await readJson<Omit<Lens, 'source'>>(where);
    own(lens.id, where);
    // a section's id need only be its lens's own: tags write it 'redemptive/creation'
    const sections = new Set<string>();
    const build = (r: LensRange): LensRange<number> => {
        if (!/^[a-z0-9-]+$/.test(r.id) || sections.has(r.id))
            fail(
                `${where} '${r.id}': needs a lowercase id no other section has`,
            );
        sections.add(r.id);
        const at = (end: Year | string, pick: 0 | 1): number => {
            if (lens.over === 'time') {
                if (typeof end !== 'number')
                    fail(`${where} '${r.id}': a time lens needs years`);
                return Number(end);
            }
            const span =
                typeof end === 'string' ? parseRef(end, findBook) : undefined;
            if (!span)
                fail(`${where} '${r.id}': can't read the verse ref '${end}'`);
            return span?.[pick] ?? 0;
        };
        // a section may have no passages or years yet, but never just one end
        if ((r.from === undefined) !== (r.until === undefined))
            fail(`${where} '${r.id}': needs both ends, or neither`);
        return {
            ...r,
            from: r.from === undefined ? undefined : at(r.from, 0),
            until: r.until === undefined ? undefined : at(r.until, 1),
            also: r.also?.map((x) => ({
                from: at(x.from, 0),
                until: at(x.until, 1),
            })),
            parts: r.parts?.map(build),
        };
    };
    // each flag flies from an own entry, or from what's still to come, and has an id of its own
    // in the lens
    const flagIds = new Set<string>();
    for (const f of lens.flags ?? []) {
        if (!/^[a-z0-9-]+$/.test(f.id) || flagIds.has(f.id))
            fail(
                `${where} flag '${f.id}': needs a lowercase id no other flag has`,
            );
        flagIds.add(f.id);
        if (f.yet) {
            if (f.at !== undefined)
                fail(
                    `${where} flag '${f.id}': flies from an entry or yet, not both`,
                );
        } else if (
            !events.some((e) => e.id === f.at && e.source !== 'theographic')
        )
            fail(`${where} flag '${f.id}': no own entry '${f.at}' to fly from`);
    }
    lenses.push({ ...lens, source, ranges: lens.ranges.map(build) });
}
// a covenant's arc hangs from one of the Covenantal lens's milestones
const covenantal = lenses.find((l) => l.id === 'covenantal');
const covenants = new Set(covenantal?.flags?.map((f) => f.id));
const readings = new Set(covenantal?.readings?.map((r) => r.id));
for (const t of threads) {
    if (t.covenant !== undefined && !covenants.has(t.covenant))
        fail(
            `data/mine/threads.json '${t.id}': no Covenantal milestone '${t.covenant}'`,
        );
    if (t.reading !== undefined && !readings.has(t.reading))
        fail(
            `data/mine/threads.json '${t.id}': no Covenantal reading '${t.reading}'`,
        );
}
// what a lens leaves unfaded is among the entries
for (const l of lenses)
    for (const id of l.unfaded ?? [])
        if (!events.some((e) => e.id === id))
            fail(`data/mine/lenses '${l.id}' unfaded: no entry '${id}'`);

// a tag names a tagged view and a place in it, or overrides a section of a lens over the text
const tagged = new Set(
    tagViews.flatMap((v) => v.tags.map((t) => `${v.id}/${t.id}`)),
);
for (const l of lenses)
    if (l.over === 'text')
        for (const r of l.ranges) tagged.add(`${l.id}/${r.id}`);
/** the views run as eras, each tag from an entry, or a year where none marks it */
const eraViews = new Set(
    tagViews.filter((v) => v.tags.some((t) => t.from)).map((v) => v.id),
);
for (const v of tagViews)
    for (const t of v.tags)
        if (t.from !== undefined && t.at !== undefined)
            fail(
                `data/mine/tags.json '${v.id}/${t.id}': starts at an entry or a year, not both`,
            );
        else if (
            t.from !== undefined &&
            !events.some((e) => e.id === t.from && e.source !== 'theographic')
        )
            fail(
                `data/mine/tags.json '${v.id}/${t.id}': from '${t.from}' isn't an own entry`,
            );
for (const e of events) {
    if (e.source === 'theographic') continue;
    const where = `${dirs[e.source]}/events.json '${e.id}'`;
    // a collection is an own entry, and may sit in another, but never in itself
    if (e.partOf !== undefined) {
        const own = (
            id: string | undefined,
        ): (typeof events)[number] | undefined =>
            events.find((x) => x.id === id && x.source !== 'theographic');
        const whole = own(e.partOf);
        if (!whole || whole === e)
            fail(`${where}: partOf '${e.partOf}' isn't another own entry`);
        else if (whole.period)
            fail(
                `${where}: partOf '${e.partOf}' is a period, which holds nothing`,
            );
        else {
            const seen = [e.id];
            for (
                let w: (typeof events)[number] | undefined = whole;
                w;
                w = own(w.partOf)
            ) {
                if (seen.includes(w.id)) {
                    fail(
                        `${where}: partOf runs round in a loop through '${w.id}'`,
                    );
                    break;
                }
                seen.push(w.id);
            }
        }
    }
    for (const t of e.tags ?? [])
        if (eraViews.has(t.split('/')[0] ?? ''))
            fail(
                `${where}: '${t}' comes from where it falls, so it isn't typed`,
            );
        else if (!tagged.has(t))
            fail(
                t.startsWith('archaeological/')
                    ? `${where}: '${t}' comes from the date, so it isn't typed`
                    : `${where}: no tag '${t}' in data/mine/tags.json`,
            );
    if (e.historicity !== undefined && !(e.historicity in historicities))
        fail(
            `${where}: historicity should be one of ${Object.keys(historicities).join(', ')}`,
        );
    if (e.branch !== undefined) {
        const b = branches.find((x) => x.id === e.branch);
        if (!b || b.source !== e.source)
            fail(`${where}: no branch '${e.branch}' in its branches.json`);
    }
    // a collection and its parts are on one line
    const whole = events.find((x) => x.id === e.partOf);
    if (whole && whole.branch !== e.branch)
        fail(
            `${where}: on ${e.branch ?? 'the main line'}, but '${whole.id}' is on ${whole.branch ?? 'the main line'}`,
        );
    if (e.agreement !== undefined && !(e.agreement in agreements))
        fail(
            `${where}: agreement should be one of ${Object.keys(agreements).join(', ')}`,
        );
}

// every mix of answers must settle every date that's counted from something
const mixes = questions.reduce<Choice[]>(
    (all, q) =>
        all.flatMap((c) => q.answers.map((a) => ({ ...c, [q.id]: a.id }))),
    [{}],
);
const ownEvents = events.filter((e) => e.source !== 'theographic');
for (const mix of mixes) {
    const unsettled: Unsettled[] = [];
    under(ownEvents, questions, mix, unsettled);
    for (const u of unsettled)
        fail(
            `events.json '${u.id}': ${u.why}, under ${Object.values(mix).join(', ')}`,
        );
}

// the owner's corrections to where places are
const mends = await readOwn<Partial<Spot> & { id: string }>(
    'data/mine/spots.json',
);
for (const m of mends)
    if (!places.some((x) => x.id === m.id))
        fail(`data/mine/spots.json: no place '${m.id}'`);

/** 'Antioch (Pisidia)' is Antioch */
const plain = (name: string): string => name.replace(/ \(.*\)$/, '');
const placed = events.filter((e) => !shelved.has(e.source));
// everyone an entry's tagged with who has no card
const sketched = sketches({
    ids: [...new Set(placed.flatMap((e) => e.people))].filter(
        (id) => !carded.has(id),
    ),
    mends: await readOwn<Mend>('data/mine/sketches.json'),
    people,
    mentions,
    female: new Set(
        tPeople
            .filter((p) => p.fields.gender === 'Female')
            .map((p) => ids.people[p.id]!),
    ),
    cards,
    places: new Set(places.map((x) => plain(x.name))),
    books,
    versesOf: (b) => text.get(b.aliases[0] ?? b.name) ?? [],
    spansOf: refVerses,
    fail,
});

if (problems.length) {
    console.error(problems.join('\n'));
    console.error(
        `\n${problems.length} problem${problems.length === 1 ? '' : 's'}, nothing written`,
    );
    process.exit(1);
}

// sorted by their dates under the default answers
const settled = new Map(
    under(ownEvents, questions, defaults(questions)).map((e) => [e.id, e.when]),
);
/** an event's default date, or failing that its first that's a year */
const firstDate = (e: Event): When | undefined => {
    const found = settled.get(e.id);
    if (found) return found;
    const spec = [e.when, ...Object.values(e.dates ?? {})].find(
        (w) => w?.at !== undefined,
    );
    return spec?.at === undefined ? undefined : { ...spec, at: spec.at };
};
/** where a thing first shows on the timeline, for sorting */
const start = (p: Person): number => p.born?.at ?? p.seen?.[0] ?? Infinity;
const ownById = new Map(events.map((e) => [e.id, e]));
/** whether a is counted, through any number of steps, from b */
const countedFrom = (a: Event, b: Event): boolean => {
    const seen = new Set<string>();
    for (let from = a.when?.from; from && !seen.has(from);) {
        if (from === b.id) return true;
        seen.add(from);
        from = ownById.get(from)?.when?.from;
    }
    return false;
};
events.sort(
    (a, b) =>
        (firstDate(a)?.at ?? 0) - (firstDate(b)?.at ?? 0) ||
        // no month sits mid-year, as its dot does
        (firstDate(a)?.month ?? 6.5) - (firstDate(b)?.month ?? 6.5) ||
        (firstDate(a)?.day ?? '').localeCompare(firstDate(b)?.day ?? '') ||
        Number(countedFrom(a, b)) - Number(countedFrom(b, a)) ||
        (a.verses[0]?.[0] ?? 0) - (b.verses[0]?.[0] ?? 0),
);
people.sort((a, b) => start(a) - start(b));

// where the places named are
const named = new Set([
    ...placed.flatMap((e) => e.places),
    ...cards.map((c) => c.id),
]);
const areas = await regions();
const spots = places
    .filter((x) => named.has(x.id))
    .flatMap(({ id, name, lat, lon, kind }): Spot[] => {
        const mend = mends.find((m) => m.id === id);
        const box = areas.get(id)?.box;
        const s = { id, name, lat, lon, kind, box, ...mend };
        return s.lat === undefined || s.lon === undefined
            ? []
            : [{ ...s, lat: s.lat, lon: s.lon }];
    });

/** names that could be a person's, another place's, or a plain word */
const doubtful = (n: string): boolean =>
    n.length <= 3 ||
    people.some((x) => x.name === n) ||
    places.filter((x) => !x.canonical && plain(x.name) === n).length > 1 ||
    cards.some((c) => c.tagged?.includes(n));
// the places entries are tagged with that have no card, only somewhere on the map
const bare = spots
    .filter((s) => !carded.has(s.id))
    .flatMap((s): Card[] => {
        const all = [plain(s.name), ...(s.names ?? [])].filter(
            (n) =>
                !cards.some(
                    (c) =>
                        places.some((x) => x.id === c.id) &&
                        c.names.includes(n),
                ),
        );
        return all.length
            ? [
                  {
                      id: s.id,
                      title: s.name,
                      is: '',
                      about: '',
                      names: all.filter((n) => !doubtful(n)),
                      tagged: all.filter(doubtful),
                      place: true,
                      bare: true,
                  },
              ]
            : [];
    });

await rm(out, { recursive: true, force: true });
await mkdir(`${out}/text`, { recursive: true });
const write = (name: string, data: unknown): Promise<void> =>
    writeFile(`${out}/${name}`, JSON.stringify(data));

await Promise.all([
    write('books.json', books),
    write('extra-books.json', extraBooks),
    write(
        'events.json',
        events.filter((e) => !shelved.has(e.source)),
    ),
    write('people.json', people),
    write('mentions.json', mentions),
    write('places.json', places),
    write('spots.json', spots),
    write('land.json', {
        ...(await land()),
        areas: Object.fromEntries([...areas].map(([id, r]) => [id, r.washes])),
    } satisfies Land),
    write('threads.json', threads),
    write('paths.json', paths),
    write('cards.json', [
        ...cards.map((c) => ({
            ...c,
            place: places.some((x) => x.id === c.id),
        })),
        ...bare,
        ...sketched,
    ]),
    write('lenses.json', lenses),
    write('dating.json', questions),
    write('tags.json', tagViews),
    write('branches.json', branches),
    ...books.map((b) =>
        write(`text/${b.osis}.json`, {
            verses: text.get(b.aliases[0] ?? b.name) ?? [],
            heads: heads.get(b.order) ?? [],
        } satisfies BookText),
    ),
    writeFile(idsPath, JSON.stringify(ids, null, 4) + '\n'),
]);

const ranks = (items: { rank: number }[]): string =>
    [0, 1, 2, 3]
        .map((r) => items.filter((i) => i.rank === r).length)
        .join(' / ');
console.log(`books ${books.length}, verses ${order.size}`);
console.log(
    `events ${placed.length} (ranks ${ranks(placed)}; ${events.length - placed.length} shelved)`,
);
console.log(`people ${people.length} (ranks ${ranks(people)})`);
console.log(
    `places ${places.length}, threads ${threads.length}, paths ${paths.length}, lenses ${lenses.length}, overrides ${overridden}`,
);
for (const [what, n] of skipped) console.log(`skipped ${n} ${what}`);
