// /dev: the editor for my own entries, on the dev server only. The timeline runs across the top;
// below it sit the list of entries, the form for one, and the passages it cites, to read alongside

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import './style.css';
import {
    agreements,
    historicities,
    type Agreement,
    type Book,
    type BookText,
    type Branch,
    type Choice,
    type DateSpec,
    type Dated,
    type Event,
    type Historicity,
    type Lens,
    type MineEvent,
    type Question,
    type Span,
    type TagView,
    type When,
    type Year,
} from '../shared/data.ts';
import {
    bookFinder,
    bookOf,
    chapterOf,
    parseRef,
    spanLabel,
    verse,
    verseOf,
} from '../shared/refs.ts';
import { defaults, startOf, under } from '../shared/dating.ts';
import { button, el } from './dom.ts';
import { steer } from './input.ts';
import { spot, story } from './story.ts';
import { load } from './load.ts';
import { place, unplace, yearLabel } from './ticks.ts';
import { timeline } from './timeline.ts';
import { fromUrl, mover, spanOf } from './view.ts';

/** what a save says back: whether it went in, and the build's report */
type Saved = { ok: boolean; log: string };

const api = '/dev/api/events';
/** the most verses shown for one reference */
const mostVerses = 300;

const ranks: [number, string][] = [
    [0, 'Key'],
    [1, 'Most important'],
    [2, 'Normal'],
    [3, 'Minor'],
];

/** my entries as the build made them, for the timeline */
const mine = async (): Promise<Event[]> =>
    (await load<Event[]>('events.json')).filter((e) => e.source === 'mine');

const [
    books,
    questions,
    tagViews,
    lenses,
    branches,
    entriesAtStart,
    builtAtStart,
] = await Promise.all([
    load<Book[]>('books.json'),
    load<Question[]>('dating.json'),
    load<TagView[]>('tags.json'),
    load<Lens<number>[]>('lenses.json'),
    load<Branch[]>('branches.json'),
    fetch(api, { cache: 'no-store' }).then(
        (r) => r.json() as Promise<MineEvent[]>,
    ),
    mine(),
    document.fonts.load('17px "Newsreader Variable"'),
    document.fonts.load('13px "Inter Variable"'),
]);
/** my entries as written in data/mine/events.json */
let entries = entriesAtStart;
let built = builtAtStart;
const find = bookFinder(books);
const byOrder = new Map(books.map((b) => [b.order, b]));

/** the answer whose date the form edits: '' for the default, else 'exodus/early' */
let dating = '';
/** the Historical-Critical answers, bar the one being edited */
const choiceOf = (answer: string): Choice => {
    const c = defaults(questions);
    const [q, a] = answer.split('/');
    if (q && a) c[q] = a;
    return c;
};
/** the entries on the timeline: dated under the answer being edited, and the rest in story */
const drawn = (): Dated[] => {
    const dated = under(built, questions, choiceOf(dating));
    return [...dated, ...story(built, dated)];
};

/** each entry's date, worked out under an answer */
const settled = (list: MineEvent[], answer: string): Map<string, When> =>
    new Map(
        under(list, questions, choiceOf(answer)).map((e) => [e.id, e.when]),
    );

/** entries by their default dates */
const byYear = (list: MineEvent[]): MineEvent[] => {
    const years = settled(list, '');
    return [...list].sort(
        (a, b) =>
            (years.get(a.id)?.at ?? 0) - (years.get(b.id)?.at ?? 0) ||
            a.title.localeCompare(b.title),
    );
};

const slug = (s: string): string =>
    s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

const input = (type = 'text', className = 'st-input'): HTMLInputElement => {
    const node = el('input', className);
    node.type = type;
    return node;
};

/** a year typed as people write it, with BC or AD, kept as an astronomical year */
type YearBox = {
    node: HTMLElement;
    get: () => Year | undefined;
    set: (y: Year | undefined) => void;
};

const yearBox = (): YearBox => {
    const num = input('number', 'st-input st-year');
    num.min = '1';
    const era = el(
        'select',
        'st-select',
        el('option', '', 'BC'),
        el('option', '', 'AD'),
    );
    return {
        node: el('span', 'st-year-box', num, era),
        get: () => {
            const n = Number(num.value);
            if (!num.value || !Number.isInteger(n) || n < 1) return undefined;
            // there's no year 0: 1 BC is 0, 2 BC is -1
            return era.value === 'BC' ? 1 - n : n;
        },
        set: (y) => {
            num.value = y === undefined ? '' : String(y <= 0 ? 1 - y : y);
            if (y !== undefined) era.value = y <= 0 ? 'BC' : 'AD';
        },
    };
};

const field = (label: string, ...nodes: (Node | string)[]): HTMLLabelElement =>
    el('label', 'st-field', el('span', 'st-pick-label', label), ...nodes);
const hint = (text: string): HTMLSpanElement => el('span', 'st-hint', text);

// the timeline
const canvas = el('canvas', 'st-timeline');
const view = timeline(canvas);
const move = mover(spanOf(drawn()), fromUrl() ?? spanOf(drawn()), view.draw);

/** bring an entry to the middle of the timeline and pick it */
const show = (id: string): void => {
    const e = drawn().find((b) => b.id === id);
    if (!e) return;
    view.focus(e);
    const { from, until } = move.now();
    const half = (until - from) / 2;
    const at = spot(e);
    move.go({ from: at - half, until: at + half });
};

/** the timeline after the entries or the chronology change */
const redraw = (): void => {
    const shown = drawn();
    // time may begin with an entry, as it does with creation for a young earth
    const id = startOf(questions, choiceOf(dating));
    const first = id ? shown.find((e) => e.id === id) : undefined;
    view.fill('above', shown);
    view.begin(first && place(first.when.at));
    move.reworld(spanOf(shown), !!first);
};

// the form
const title = input();
const id = input();
const at = yearBox();
const until = yearBox();
const earliest = yearBox();
const latest = yearBox();
const rough = input('checkbox', '');
const collection = input('checkbox', '');
const hides = input('checkbox', '');
const period = input('checkbox', '');
const disputed = input('checkbox', '');
const datingPick = el(
    'select',
    'st-select',
    el('option', '', 'Historical-Critical (the default)'),
    ...questions.flatMap((q) =>
        q.answers.slice(1).map((a) => {
            const option = el('option', '', `${q.title}: ${a.title}`);
            option.value = `${q.id}/${a.id}`;
            return option;
        }),
    ),
);
datingPick.options[0]!.value = '';

/** a year, or counted from a question's year or another entry */
const mode = el(
    'select',
    'st-select',
    el('option', '', 'A year'),
    el('option', '', 'Counted from'),
);
mode.options[0]!.value = 'year';
mode.options[1]!.value = 'counted';
const fromPick = el('select', 'st-select');
const count = input('number', 'st-input st-year');
count.min = '0';
const direction = el(
    'select',
    'st-select',
    el('option', '', 'before'),
    el('option', '', 'after'),
);

/** what a date can count from: the questions with years, then the other entries */
const anchors = (): void => {
    const keep = fromPick.value;
    const option = (value: string, label: string): HTMLOptionElement => {
        const node = el('option', '', label);
        node.value = value;
        return node;
    };
    fromPick.replaceChildren(
        ...questions
            .filter((q) => q.answers.some((a) => a.year))
            .map((q) => option(q.id, `The ${q.title} (as answered)`)),
        ...byYear(entries)
            .filter((e) => e.id !== current?.id)
            .map((e) => option(e.id, e.title)),
    );
    fromPick.value = keep;
};
const rank = el(
    'select',
    'st-select',
    ...ranks.map(([n, label]) => {
        const option = el('option', '', label);
        option.value = String(n);
        return option;
    }),
);
const verses = el('textarea', 'st-input');
verses.rows = 4;
verses.placeholder = 'Gen.12.1-9\nHeb 11:8-10';
const note = el('textarea', 'st-input');
note.rows = 3;
const basis = el('textarea', 'st-input');
basis.rows = 2;
const significance = el('textarea', 'st-input');
significance.rows = 2;
const thread = el('textarea', 'st-input');
thread.rows = 3;
const messianic = el('textarea', 'st-input');
messianic.rows = 2;
const evidence = el('textarea', 'st-input');
evidence.rows = 2;
const description = el('textarea', 'st-input');
description.rows = 3;
const historicity = el(
    'select',
    'st-select',
    el('option', '', 'Not rated'),
    ...Object.entries(historicities).map(([value, label]) => {
        const option = el('option', '', label);
        option.value = value;
        return option;
    }),
);
historicity.options[0]!.value = '';
const agreement = el(
    'select',
    'st-select',
    el('option', '', 'From the date'),
    ...Object.entries(agreements).map(([value, label]) => {
        const option = el('option', '', label);
        option.value = value;
        return option;
    }),
);
agreement.options[0]!.value = '';
const branch = el(
    'select',
    'st-select',
    el('option', '', 'Main line'),
    ...branches
        .filter((b) => b.source === 'mine')
        .map((b) => {
            const option = el('option', '', b.title);
            option.value = b.id;
            return option;
        }),
);
branch.options[0]!.value = '';

/** a box per tag, by its full name: 'covenantal/abrahamic' */
const tagBoxes = new Map<string, HTMLInputElement>();
// a div, not a label: each box has a label of its own
// eras come from where an entry falls, so they aren't ticked
const tagFields = tagViews
    .filter((v) => !v.tags.some((t) => t.from))
    .map((v) =>
        el(
            'div',
            'st-field',
            el('span', 'st-pick-label', v.title),
            el(
                'span',
                'st-tags',
                ...v.tags.map((t) => {
                    const box = input('checkbox', '');
                    tagBoxes.set(`${v.id}/${t.id}`, box);
                    const label = el('label', 'st-check', box, t.title);
                    if (t.note) label.title = t.note;
                    return label;
                }),
            ),
        ),
    );

/** for each lens over the text that tells the story, a section that overrides the one its passages give */
const overrides = lenses
    .filter((l) => l.over === 'text' && l.flags?.length)
    .map((l) => {
        const pick = el(
            'select',
            'st-select',
            el('option', '', 'From the passages'),
            ...l.ranges.map((r) => {
                const option = el('option', '', r.title);
                option.value = `${l.id}/${r.id}`;
                return option;
            }),
        );
        pick.options[0]!.value = '';
        return { lens: l, pick };
    });
const heading = el('h2', 'st-pane-title');
const status = el('p', 'st-status');
const remove = button('Delete', () => void drop());

/** the entry being edited, or none for a new one */
let current: MineEvent | undefined;
/** the id was typed by hand, so the title no longer sets it */
let idTyped = false;
/** the entry's dates by answer while it's being edited, '' for the default */
let working: Record<string, DateSpec | undefined> = {};

const say = (text: string, bad = false): void => {
    status.textContent = text;
    status.classList.toggle('st-bad', bad);
};

const fill = (e: MineEvent | undefined): void => {
    current = e;
    idTyped = !!e;
    heading.textContent = e ? 'Editing' : 'New entry';
    title.value = e?.title ?? '';
    id.value = e?.id ?? '';
    id.readOnly = !!e;
    working = { ...e?.dates, '': e?.when };
    anchors();
    loadDate();
    rank.value = String(e?.rank ?? 2);
    verses.value = e?.verses?.join('\n') ?? '';
    note.value = e?.note ?? '';
    basis.value = e?.basis ?? '';
    significance.value = e?.significance ?? '';
    thread.value = e?.thread ?? '';
    messianic.value = e?.messianic ?? '';
    evidence.value = e?.evidence ?? '';
    description.value = e?.description ?? '';
    historicity.value = e?.historicity ?? '';
    agreement.value = e?.agreement ?? '';
    branch.value = e?.branch ?? '';
    collection.checked = !!e?.collection;
    hides.checked = !!e?.hides;
    period.checked = !!e?.period;
    for (const [tag, box] of tagBoxes) box.checked = !!e?.tags?.includes(tag);
    for (const { lens, pick } of overrides)
        pick.value = e?.tags?.find((t) => t.startsWith(`${lens.id}/`)) ?? '';
    remove.disabled = !e;
    say('');
    list();
    void passages();
};

/** show the year fields or the counting ones */
const showMode = (): void => {
    const counted = mode.value === 'counted';
    for (const node of yearOnly) node.hidden = counted;
    countRow.hidden = !counted;
};

/** put the date under the chosen answer into the form */
const loadDate = (): void => {
    const w = working[dating];
    mode.value = w?.from ? 'counted' : 'year';
    fromPick.value = w?.from ?? fromPick.options[0]?.value ?? '';
    count.value = String(w?.before ?? w?.after ?? '');
    direction.value = w?.after !== undefined ? 'after' : 'before';
    showMode();
    at.set(w?.at);
    until.set(w?.until);
    earliest.set(w?.earliest);
    latest.set(w?.latest);
    rough.checked = !!w?.rough;
    disputed.checked = !!w?.disputed;
};

/** the form's date for the chosen answer: none if it's left blank, or what's wrong */
const readDate = (): DateSpec | undefined | string => {
    if (mode.value === 'counted') {
        if (!count.value) return undefined;
        const n = Number(count.value);
        if (!Number.isInteger(n) || n < 0)
            return 'Count a whole number of years.';
        if (!fromPick.value) return 'Pick what it counts from.';
        // bounds, a day and a month written in the file stay as they were
        const was = working[dating];
        return {
            ...(was?.from
                ? {
                      until: was.until,
                      lasting: was.lasting,
                      earliest: was.earliest,
                      latest: was.latest,
                  }
                : {}),
            day: was?.day,
            month: was?.month,
            from: fromPick.value,
            [direction.value === 'after' ? 'after' : 'before']: n,
            rough: rough.checked || undefined,
            disputed: disputed.checked || undefined,
        };
    }
    const year = at.get();
    const end = until.get();
    const low = earliest.get();
    const high = latest.get();
    if (year === undefined)
        return (end ?? low ?? high)
            ? 'Give it a year, or clear the other dates.'
            : undefined;
    if (end !== undefined && end < year)
        return "It can't end before it starts.";
    if (low !== undefined && low > year)
        return "The earliest it could be can't come after its year.";
    if (high !== undefined && high < (end ?? year))
        return "The latest it could be can't come before it ends.";
    // a day or month, if the file has one, stays as it was
    return {
        day: working[dating]?.day,
        month: working[dating]?.month,
        at: year,
        until: end,
        earliest: low,
        latest: high,
        rough: rough.checked || undefined,
        disputed: disputed.checked || undefined,
    };
};

/** keep the form's date, then show another answer's, on the timeline too */
const switchDating = (c: string): void => {
    const w = readDate();
    if (typeof w === 'string') {
        datingPick.value = dating;
        return say(w, true);
    }
    working[dating] = w;
    dating = c;
    loadDate();
    redraw();
    list();
};
datingPick.addEventListener('change', () => switchDating(datingPick.value));

/** the form as an entry, or what's wrong with it */
const read = (): MineEvent | string => {
    const name = title.value.trim();
    const key = id.value.trim();
    const w = readDate();
    if (typeof w === 'string') return w;
    working[dating] = w;
    const when = working[''];
    const dates = Object.fromEntries(
        Object.entries(working).filter(
            (pair): pair is [string, DateSpec] => pair[0] !== '' && !!pair[1],
        ),
    );
    const refs = verses.value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
    const unread = refs.find((r) => !parseRef(r, find));
    if (!name) return 'Give it a title.';
    if (!/^[a-z0-9-]+$/.test(key))
        return 'The id should be lowercase words joined by hyphens.';
    if (!current && entries.some((e) => e.id === key))
        return `The id '${key}' is already used.`;
    // a collection may go without, and run from its first part to its last
    if (
        !when &&
        !Object.keys(dates).length &&
        !entries.some((e) => e.partOf === key)
    )
        return 'Give it a date under at least one answer, or parts to take it from.';
    if (unread) return `Can't read the reference '${unread}'.`;
    const importance = Number(rank.value);
    const tags = [
        ...overrides.map((o) => o.pick.value).filter(Boolean),
        ...[...tagBoxes].filter(([, box]) => box.checked).map(([t]) => t),
    ];
    // anything this form doesn't show, like people or a day, stays as it was
    return {
        ...current,
        id: key,
        title: name,
        when,
        dates: Object.keys(dates).length ? dates : undefined,
        verses: refs.length ? refs : undefined,
        rank: importance === 2 ? undefined : importance,
        tags: tags.length ? tags : undefined,
        historicity: (historicity.value || undefined) as
            Historicity | undefined,
        evidence: evidence.value.trim() || undefined,
        agreement: (agreement.value || undefined) as Agreement | undefined,
        branch: branch.value || undefined,
        collection: collection.checked || undefined,
        hides: hides.checked || undefined,
        period: period.checked || undefined,
        basis: basis.value.trim() || undefined,
        significance: significance.value.trim() || undefined,
        thread: thread.value.trim() || undefined,
        messianic: messianic.value.trim() || undefined,
        description: description.value.trim() || undefined,
        note: note.value.trim() || undefined,
    };
};

/** send the whole list; the build checks it, and nothing changes if it finds a problem */
const put = async (next: MineEvent[], done: string): Promise<boolean> => {
    say('Saving…');
    const res = await fetch(api, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(byYear(next)),
    });
    const saved = (await res.json()) as Saved;
    if (!saved.ok) {
        say(saved.log.trim(), true);
        return false;
    }
    entries = next;
    built = await mine();
    redraw();
    say(done);
    return true;
};

const save = async (): Promise<void> => {
    const e = read();
    if (typeof e === 'string') return say(e, true);
    const next = [...entries.filter((x) => x.id !== e.id), e];
    if (!(await put(next, `Saved ‘${e.title}’.`))) return;
    const done = status.textContent ?? '';
    fill(e);
    say(done);
    show(e.id);
};

const drop = async (): Promise<void> => {
    const e = current;
    if (!e) return;
    if (!confirm(`Delete ‘${e.title}’? It comes out of data/mine/events.json.`))
        return;
    if (
        !(await put(
            entries.filter((x) => x.id !== e.id),
            `Deleted ‘${e.title}’.`,
        ))
    )
        return;
    const done = status.textContent ?? '';
    fill(undefined);
    say(done);
};

title.addEventListener('input', () => {
    if (!idTyped) id.value = slug(title.value);
});
id.addEventListener('input', () => (idTyped = true));

const yearField = field('Year', at.node);
const untilField = field(
    'Lasted until',
    until.node,
    hint('Leave blank for a moment in time.'),
);
const rangeRow = el(
    'div',
    'st-row',
    field('As early as', earliest.node),
    field('As late as', latest.node),
);
const rangeHint = hint(
    'Fill these in only when the date could fall anywhere between two years.',
);
/** the fields only a year has */
const yearOnly = [yearField, untilField, rangeRow, rangeHint];
const countRow = el(
    'div',
    'st-row',
    field('Years', count),
    field('', direction),
    field('From', fromPick),
);
mode.addEventListener('change', showMode);

const form = el(
    'form',
    'st-form',
    field('Title', title),
    field(
        'Id',
        id,
        hint('Lowercase words joined by hyphens; fixed once saved.'),
    ),
    field(
        'Dates under',
        datingPick,
        hint(
            'An answer keeps its own date only where it moves this one. Leave it blank otherwise.',
        ),
    ),
    field(
        'Date',
        mode,
        hint(
            'Counted from the Exodus or another entry, it moves with them. A date counted from a question is marked disputed.',
        ),
    ),
    el(
        'div',
        'st-row',
        yearField,
        el('label', 'st-check', rough, 'Roughly'),
        el('label', 'st-check', disputed, 'Disputed'),
    ),
    countRow,
    untilField,
    rangeRow,
    rangeHint,
    field(
        'Agreement',
        agreement,
        hint(
            'How far the date is agreed. Left alone: disputed if it hangs on a question, conventional if rough.',
        ),
    ),
    field('Dating basis', basis, hint('Why the date is what it is.')),
    field(
        'Historicity',
        historicity,
        hint('Whether it happened, apart from when. See TAGGING.md.'),
    ),
    field('Evidence', evidence, hint('Why its historicity is what it is.')),
    field('Importance', rank),
    field('Branch', branch, hint('The line it sits on. See BRANCHES.md.')),
    el(
        'label',
        'st-check',
        collection,
        'A collection, even before it holds anything',
    ),
    el('label', 'st-check', hides, 'Hides once open, leaving only its parts'),
    el(
        'label',
        'st-check',
        period,
        'A period, a stretch of time that holds nothing',
    ),
    field(
        'Passages',
        verses,
        hint('One reference per line, like Gen.12.1-9 or John 3:16.'),
    ),
    ...overrides.map(({ lens, pick }) =>
        field(
            lens.title,
            pick,
            hint('Only when its passages put it in the wrong section.'),
        ),
    ),
    ...tagFields,
    field('Description', description, hint('What it is, in plain words.')),
    field('Significance', significance),
    field('Scarlet Thread', thread, hint('Where it sits in the whole story.')),
    field(
        'Messianic',
        messianic,
        hint('The promise of the Messiah it holds, if any.'),
    ),
    field('Note', note),
    el(
        'div',
        'st-actions',
        button('Save', () => void save()),
        remove,
    ),
    status,
);
form.addEventListener('submit', (e) => {
    e.preventDefault();
    void save();
});

// the list
const listNode = el('ul', 'st-list');
const list = (): void => {
    const years = settled(entries, dating);
    const items = byYear(entries).map((e) => {
        const when = years.get(e.id);
        const item = el(
            'button',
            'st-list-item',
            el('span', 'st-list-year', when ? yearLabel(when.at) : '—'),
            e.title,
        );
        item.type = 'button';
        if (e.id === current?.id) item.classList.add('st-on');
        item.addEventListener('click', () => {
            fill(e);
            show(e.id);
        });
        return el('li', '', item);
    });
    listNode.replaceChildren(
        ...(items.length
            ? items
            : [
                  el(
                      'li',
                      'st-hint',
                      'Nothing yet. Click the timeline to start an entry at that year.',
                  ),
              ]),
    );
};

// the passages
const texts = new Map<string, Promise<string[][]>>();
const textOf = (b: Book): Promise<string[][]> => {
    let text = texts.get(b.osis);
    if (!text) {
        text = load<BookText>(`text/${b.osis}.json`).then((t) => t.verses);
        texts.set(b.osis, text);
    }
    return text;
};

/** a run's verses as [chapter, verse, text], up to the most shown */
const versesOf = async ([first, last]: Span): Promise<
    [number, number, string][]
> => {
    const out: [number, number, string][] = [];
    let v = first;
    while (v <= last && out.length < mostVerses) {
        const book = byOrder.get(bookOf(v));
        if (!book) break;
        const c = chapterOf(v);
        const line = (await textOf(book))[c - 1]?.[verseOf(v) - 1];
        if (line !== undefined) {
            out.push([c, verseOf(v), line]);
            v++;
        } else if (c < book.chapters.length) v = verse(book.order, c + 1, 1);
        else v = verse(book.order + 1, 1, 1);
    }
    return out;
};

const reading = el('div', 'st-passages');
/** newer readings win over slower older ones */
let ticket = 0;
const passages = async (): Promise<void> => {
    const turn = ++ticket;
    const refs = verses.value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
    const blocks = await Promise.all(
        refs.map(async (ref) => {
            const span = parseRef(ref, find);
            if (!span)
                return el(
                    'section',
                    'st-passage',
                    el('h3', 'st-passage-ref', ref),
                    hint("Can't read this reference yet."),
                );
            const lines = await versesOf(span);
            const text = el('p', 'st-passage-text');
            let chapter = 0;
            for (const [c, v, line] of lines) {
                text.append(
                    el(
                        'sup',
                        'st-verse-no',
                        c === chapter ? String(v) : `${c}:${v}`,
                    ),
                    line,
                    ' ',
                );
                chapter = c;
            }
            return el(
                'section',
                'st-passage',
                el('h3', 'st-passage-ref', spanLabel(span, byOrder)),
                text,
                ...(lines.length === mostVerses
                    ? [hint(`The first ${mostVerses} verses.`)]
                    : []),
            );
        }),
    );
    if (turn !== ticket) return;
    reading.replaceChildren(
        ...(blocks.length
            ? blocks
            : [
                  hint(
                      'The passages an entry cites show here, to read alongside.',
                  ),
              ]),
    );
};
let typing = 0;
verses.addEventListener('input', () => {
    clearTimeout(typing);
    typing = window.setTimeout(() => void passages(), 250);
});

// the page
document.getElementById('st-app')!.append(
    el(
        'header',
        'st-head',
        el('h1', 'st-title', 'Scarlet Thread'),
        el('span', 'st-pick-label st-editing', 'Editing'),
        el(
            'nav',
            'st-zoom',
            button('All', () => move.fit()),
            Object.assign(el('a', 'st-btn', 'View the site'), { href: '/' }),
        ),
    ),
    el(
        'div',
        'st-dev',
        canvas,
        el(
            'div',
            'st-dev-panes',
            el(
                'section',
                'st-pane',
                el('h2', 'st-pane-title', 'Entries'),
                button('New entry', () => fill(undefined)),
                listNode,
            ),
            el('section', 'st-pane', heading, form),
            el(
                'section',
                'st-pane',
                el('h2', 'st-pane-title', 'Passages'),
                reading,
            ),
        ),
    ),
);

steer(canvas, view, move, {
    pick: (e) => {
        const entry = e && entries.find((x) => x.id === e.id);
        if (entry) fill(entry);
    },
    empty: (year) => {
        // an empty spot starts a new entry there, or moves the one being started
        if (current) fill(undefined);
        const y = Math.floor(unplace(year));
        mode.value = 'year';
        showMode();
        at.set(y);
        say(`Year set to ${yearLabel(y)} from the timeline.`);
        title.focus();
    },
});

fill(undefined);
redraw();
move.go(move.now(), 'jump');
