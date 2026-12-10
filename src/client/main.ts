// Starts the site: loads the fonts and the built data, then lays out one of two views, chosen
// in the toolbar: the timeline, of one dataset or two, or the books under a lens's sections

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import './style.css';
import type {
    Book,
    Branch,
    Choice,
    Dated,
    Event,
    Lens,
    Question,
    Source,
    Span,
    TagView,
} from '../shared/data.ts';
import { defaults, startOf, under } from '../shared/dating.ts';
import { canon } from './canon.ts';
import { bar, type Pair, type Way } from './bar.ts';
import { el } from './dom.ts';
import { steer, type Way as Arrow } from './input.ts';
import { load } from './load.ts';
import { panel } from './panel.ts';
import { reader } from './reader.ts';
import { spot, story } from './story.ts';
import { strip } from './strip.ts';
import { fold, place, today } from './ticks.ts';
import { timeline, type Line, type Milestone, type Side } from './timeline.ts';
import { fromUrl, mover, spanOf, type View } from './view.ts';

const [events, books, lenses, questions, tagViews, branches] =
    await Promise.all([
        load<Event[]>('events.json'),
        load<Book[]>('books.json'),
        load<Lens<number>[]>('lenses.json'),
        load<Question[]>('dating.json'),
        load<TagView[]>('tags.json'),
        load<Branch[]>('branches.json'),
        // the canvas can't wait for a font the way text does, so they're loaded first
        document.fonts.load('17px "Newsreader Variable"'),
        document.fonts.load('13px "Inter Variable"'),
    ]);

/** the datasets a timeline can show */
type Dataset = { id: string; title: string; source: Source };
const datasets: Dataset[] = (
    [
        { id: 'history', title: 'History', source: 'history' },
        { id: 'bible', title: 'Bible dataset', source: 'theographic' },
        { id: 'mine', title: 'The Bible', source: 'mine' },
    ] satisfies Dataset[]
).filter((d) => events.some((e) => e.source === d.source));

/** a dataset's events, as written */
const entriesOf = (id: string): Event[] => {
    const source = datasets.find((d) => d.id === id)?.source;
    return source ? events.filter((e) => e.source === source) : [];
};

/** the views run as eras: each tag from the year of the entry it names to the next one's, drawn
 * from that entry's dot so it stands right at the tick */
const eraViews = tagViews.filter((v) => v.tags.some((t) => t.from));
/** the eras drawn along the line, from the last time the slots were filled */
let eras: Era[] = [];
type Era = {
    id: string;
    title: string;
    from: number;
    until: number;
    /** where it's drawn, in places on the axis */
    start: number;
    end: number;
};

/** the entries with their eras, each taking the one its year falls in, and the eras set for
 * drawing: the last runs to the end of the last entry, or of its period */
const withEras = (told: Dated[]): Dated[] => {
    const byId = new Map(told.map((e) => [e.id, e]));
    const last = Math.max(...told.map((e) => (e.when.until ?? e.when.at) + 1));
    const runs = eraViews.map((v) => {
        const starts = v.tags
            .flatMap((t) => {
                const e = t.from === undefined ? undefined : byId.get(t.from);
                // an era begun by a period spans it, start to end
                const period = e?.period && e.when.until !== undefined;
                return e
                    ? [
                          {
                              t,
                              year: e.when.at,
                              x: period ? place(e.when.at) : spot(e),
                              stop: period ? e.when.until! + 1 : undefined,
                          },
                      ]
                    : [];
            })
            .sort((a, b) => a.x - b.x);
        return {
            v,
            list: starts.map(({ t, year, x, stop }, i) => {
                const until =
                    starts[i + 1]?.year ?? stop ?? Math.max(last, year + 1);
                return {
                    id: `${v.id}/${t.id}`,
                    title: t.title,
                    from: year,
                    until,
                    start: x,
                    end: starts[i + 1]?.x ?? place(until),
                };
            }),
        };
    });
    eras =
        (runs.find((r) => r.v.id === 'biblical-historical') ?? runs[0])?.list ??
        [];
    return told.map((e) => {
        const own = (e.tags ?? []).filter(
            (t) => !eraViews.some((v) => t.startsWith(`${v.id}/`)),
        );
        const fallen = runs.flatMap(({ list }) =>
            list
                .filter((r) => r.from <= e.when.at && e.when.at < r.until)
                .map((r) => r.id),
        );
        return { ...e, tags: [...own, ...fallen] };
    });
};

/** what each slot shows under the chosen answers: its dated events, and the undated ones
 * hovering at their rough years, folding the long empty stretches between them */
const slotted = (): Record<Side, Dated[]> => {
    const all = new Map(
        [...entriesOf(chosen.above), ...entriesOf(chosen.below)].map((e) => [
            e.id,
            e,
        ]),
    );
    const dated = under([...all.values()], questions, answers);
    const told = withEras([...dated, ...story([...all.values()], dated)]);
    fold(
        told.map((e) => ({
            from: e.when.earliest ?? e.when.at,
            until: e.when.latest ?? e.when.until ?? e.when.at,
        })),
    );
    const of = (side: Side): Dated[] => {
        const ids = new Set(
            onSide(side)
                .flatMap(entriesOf)
                .map((e) => e.id),
        );
        return told.filter((e) => ids.has(e.id));
    };
    return { above: of('above'), below: of('below') };
};

const views = [
    { id: 'timeline', title: 'Events' },
    { id: 'books', title: 'Bible' },
];
/** the lenses the books view can show: those over the text */
const textLenses = lenses.filter((l) => l.over === 'text');
/** the lenses with milestones to fly on the timeline */
const flagLenses = lenses.filter((l) => l.flags?.length);

const params = new URLSearchParams(location.search);
const chosen = {
    view: params.get('view') ?? 'timeline',
    /** the first timeline, and the second if there's one */
    above: params.get('above') ?? 'mine',
    below: params.get('below') ?? '',
    /** how two share the line */
    way: (params.get('way') === 'together' ? 'together' : 'split') as Way,
    lens: params.get('lens') ?? textLenses[0]?.id ?? '',
    /** the lens whose milestones fly on the timeline */
    flags: params.get('flags') ?? flagLenses[0]?.id ?? '',
};
// an old address may name none, or the second alone, or one twice
const there = (id: string): boolean => datasets.some((d) => d.id === id);
if (!there(chosen.below)) chosen.below = '';
if (!there(chosen.above)) {
    chosen.above = chosen.below || (datasets.at(-1)?.id ?? '');
    chosen.below = '';
}
if (chosen.above === chosen.below) chosen.below = '';
/** the timelines on a side of the line: together, both are given to the one above, which
 * spreads over both sides when there's nothing below */
const onSide = (side: Side): string[] =>
    !chosen.below || chosen.way === 'split'
        ? [chosen[side]]
        : side === 'above'
          ? [chosen.above, chosen.below]
          : [];

/** the answer to each dating question; the Historical-Critical ones unless the address says */
const answers: Choice = defaults(questions);
for (const q of questions) {
    const a = params.get(q.id);
    if (a && q.answers.some((x) => x.id === a)) answers[q.id] = a;
}

/** the years the shown events cover, where the view opens */
const eventsSpan = (): View => {
    const { above, below } = slotted();
    return spanOf([...above, ...below]);
};

/** all there is to see: the events, and on to today with room past it for what's still to come */
const worldOf = (): View => {
    const w = eventsSpan();
    return {
        from: w.from,
        until: Math.max(w.until, place(today) + (w.until - w.from) * 0.06),
    };
};

const canvas = el('canvas', 'st-timeline');
const view = timeline(canvas);
const move = mover(worldOf(), fromUrl() ?? eventsSpan(), (v) => {
    view.draw(v);
    overview.look(v);
});
/** the whole timeline in small */
const overview = strip(move);

const remember = (): void => {
    const url = new URL(location.href);
    // an empty slot stays in the address as empty, so a reload keeps it empty
    for (const [key, value] of Object.entries({ ...chosen, ...answers }))
        url.searchParams.set(key, value);
    history.replaceState(null, '', url);
};

/** the picked event's id, kept so the panel follows it when the answers change its date */
let picked: string | undefined;
const card = panel(
    books,
    tagViews,
    lenses,
    () => {
        view.focus(undefined);
        pick(undefined);
    },
    (e) => {
        const all = [...shown.above, ...shown.below];
        return {
            whole: all.find((x) => x.id === e.partOf),
            line: branches.find((b) => b.id === e.branch)?.title,
            parts: all
                .filter((x) => x.partOf === e.id)
                .sort((a, b) => spot(a) - spot(b)),
        };
    },
    (e) => visit(e),
);
const pick = (e: Dated | undefined): void => {
    picked = e?.id;
    view.mark(undefined);
    card.show(e);
};
/** pick an entry from the panel and bring it into sight in the open part of the timeline:
 * a collection, or a part of one, with the collection wide enough to open */
const visit = (e: Dated): void => {
    view.focus(e);
    pick(e);
    const all = [...shown.above, ...shown.below];
    const whole = e.partOf ? all.find((x) => x.id === e.partOf) : e;
    const at = spot(e);
    const r = (whole && view.reach(whole)) ?? { from: at, until: at };
    const width = canvas.clientWidth;
    const open = card.node.offsetLeft || width;
    const room = Math.max((r.until - r.from) * 0.2, 1);
    const span = ((r.until - r.from + 2 * room) * width) / open;
    // the middle of what's wanted sits in the middle of the open part
    const centre = (r.from + r.until) / 2 + span * (0.5 - open / width / 2);
    move.go({ from: centre - span / 2, until: centre + span / 2 });
};

/** a click's pick: one the panel would cover glides into the open part of the timeline */
const choose = (e: Dated | undefined): void => {
    pick(e);
    if (!e) return;
    const open = card.node.offsetLeft;
    const x = view.scale().x(spot(e));
    if (open > 200 && x > open - 24)
        move.pan((x - open / 2) / view.scale().perYear);
};

/** pick an entry and glide it into the open part of the timeline, if it's out of sight there */
const bring = (e: Dated): void => {
    view.focus(e);
    pick(e);
    const open = card.node.offsetLeft || canvas.clientWidth;
    const x = view.scale().x(spot(e));
    if (x < 48 || x > open - 48)
        move.pan((x - open / 2) / view.scale().perYear);
};

/** the arrows, with an event picked: left and right along its row, in time, with open
 * collections' parts among them and shut ones passed over whole; down to a collection's first
 * part, zooming in to open it if it's shut, and up back to its collection. Without a pick they
 * pan as ever */
const step = (way: Arrow): boolean => {
    const all = [...shown.above, ...shown.below];
    const e = picked ? all.find((x) => x.id === picked) : undefined;
    if (!e) return false;
    const side = shown.above.includes(e) ? shown.above : shown.below;
    const by = (a: Dated, b: Dated): number => spot(a) - spot(b);
    if (way === 'down' || way === 'up') {
        const next =
            way === 'down'
                ? side.filter((x) => x.partOf === e.id).sort(by)[0]
                : side.find((x) => x.id === e.partOf);
        if (next && way === 'down' && !view.opened(e)) visit(next);
        // with nothing to go into or out to, it crosses to the line below or above
        else {
            const to = next ?? view.beside(e, way);
            if (to) bring(to);
        }
        return true;
    }
    /** the collections an entry sits in, nearest first */
    const wholesOf = (x: Dated): Dated[] => {
        const out: Dated[] = [];
        for (
            let w = side.find((y) => y.id === x.partOf);
            w && !out.includes(w);
            w = side.find((y) => y.id === w!.partOf)
        )
            out.push(w);
        return out;
    };
    // along its own line only, the one picked always on it, even inside a shut collection
    const mine = wholesOf(e);
    const row = side
        .filter(
            (x) =>
                x.branch === e.branch &&
                wholesOf(x).every((w) => view.opened(w) || mine.includes(w)),
        )
        .sort(by);
    const next = row[row.indexOf(e) + (way === 'right' ? 1 : -1)];
    if (next) bring(next);
    return true;
};

/** what each slot shows now: the very objects the timeline holds, so a pick can be found again */
const shown: Record<Side, Dated[]> = { above: [], below: [] };

/** fly the chosen lens's milestones, each at its entry if it's shown */
const plant = (): void => {
    const all = [...shown.above, ...shown.below];
    const lens = flagLenses.find((l) => l.id === chosen.flags);
    const flown = (lens?.flags ?? []).flatMap((f): Milestone[] => {
        // each reads its section of the lens, if it has one
        const r = lens?.ranges.find((x) => x.id === f.id);
        const span: Span | undefined =
            r?.from !== undefined && r.until !== undefined
                ? [r.from, r.until]
                : undefined;
        if (f.yet) return [{ title: f.title, span, flag: f }];
        const e = all.find((x) => x.id === f.at);
        return e ? [{ title: f.title, e, span, flag: f }] : [];
    });
    view.flag(flown);
    overview.mark(flown.flatMap((m) => (m.e ? [spot(m.e)] : [])));
};

/** a slot's branches, their ends placed under the chosen answers: a year, an entry's dot (for
 * `from`) or end, or else its own first and last entries */
const linesOf = (side: Side): Line[] => {
    const sources = datasets
        .filter((d) => onSide(side).includes(d.id))
        .map((d) => d.source);
    const told = shown[side].filter((e) => e.back === undefined);
    const end = (e: Dated): number => place((e.when.until ?? e.when.at) + 1);
    return branches
        .filter((b) => sources.includes(b.source))
        .flatMap((b) => {
            const own = told.filter((e) => e.branch === b.id);
            const at = (
                given: number | string | undefined,
                of: (e: Dated) => number,
                most: (...n: number[]) => number,
                year: (y: number) => number,
            ): number | undefined => {
                if (typeof given === 'number') return year(given);
                if (given !== undefined) {
                    const e = told.find((x) => x.id === given);
                    return e && of(e);
                }
                return own.length ? most(...own.map(of)) : undefined;
            };
            const from = at(b.from, spot, Math.min, place);
            if (from === undefined) return [];
            return [
                {
                    id: b.id,
                    title: b.title,
                    from,
                    until: at(b.until, end, Math.max, (y) => place(y + 1)),
                    splits: !!b.splits,
                    remerges: !!b.remerges,
                    main: b.main,
                },
            ];
        });
};

const show = (side: Side): void => {
    shown[side] = slotted()[side];
    view.fill(side, shown[side], linesOf(side));
    view.eras(
        eras.map((r) => ({
            title: r.title,
            from: r.start,
            until: r.end,
        })),
    );
    plant();
    const e = picked
        ? [...shown.above, ...shown.below].find((x) => x.id === picked)
        : undefined;
    if (e) view.focus(e);
    pick(e);
};

/** where time begins under the chosen answers, if one says: creation, for a young earth */
const beginning = (): number | undefined => {
    const id = startOf(questions, answers);
    const e = id && under(events, questions, answers).find((x) => x.id === id);
    return e ? place(e.when.at) : undefined;
};

const rebuildWorld = (): void => {
    const start = beginning();
    view.begin(start);
    const world = worldOf();
    const { above, below } = slotted();
    overview.fill({ world, events: [...above, ...below], eras });
    move.reworld(world, start !== undefined);
};

/** lay out both sides afresh: the folds hang on what both show */
const refill = (): void => {
    show('above');
    show('below');
    rebuildWorld();
};

const pickPair = ({ first, second, way }: Pair): void => {
    chosen.above = first;
    chosen.below = second;
    chosen.way = way;
    remember();
    refill();
};

/** the reader the books view opens a chapter in */
const leaf = reader(books, card.motion, () => {});

let shelf = canon(
    books,
    textLenses.find((l) => l.id === chosen.lens),
    leaf.read,
);
/** the books and their reader */
const library = el('div', 'st-library', shelf, leaf.node);

/** show the chosen view */
const lay = (): void => {
    const onTimeline = chosen.view !== 'books';
    stage.hidden = overview.node.hidden = !onTimeline;
    library.hidden = onTimeline;
    if (onTimeline) leaf.shut();
};

const pickAnswer = (question: string, id: string): void => {
    answers[question] = id;
    remember();
    refill();
};

const pickFlags = (id: string): void => {
    chosen.flags = id;
    remember();
    plant();
};

const pickView = (id: string): void => {
    chosen.view = id;
    remember();
    lay();
};

const pickLens = (id: string): void => {
    chosen.lens = id;
    remember();
    const next = canon(
        books,
        textLenses.find((l) => l.id === id),
        leaf.read,
    );
    shelf.replaceWith(next);
    shelf = next;
};

const stage = el(
    'div',
    'st-stage',
    canvas,
    card.node,
    card.thread,
    card.tab,
    card.reader,
);

// how to move, told once on a first visit and gone after the first move
if (!localStorage.getItem('st-taught')) {
    const teach = el(
        'p',
        'st-teach',
        matchMedia('(pointer: coarse)').matches
            ? 'Pinch to zoom, drag to move'
            : 'Scroll to zoom, drag to move',
    );
    stage.append(teach);
    const learnt = (): void => {
        localStorage.setItem('st-taught', '1');
        teach.classList.add('st-gone');
        void Promise.allSettled(
            teach.getAnimations().map((a) => a.finished),
        ).then(() => teach.remove());
        canvas.removeEventListener('wheel', learnt);
        canvas.removeEventListener('pointerdown', learnt);
    };
    canvas.addEventListener('wheel', learnt, { passive: true });
    canvas.addEventListener('pointerdown', learnt);
}
const app = document.getElementById('st-app')!;
/** the site's title, large and faint */
const title = el('h1', 'st-backdrop-title', 'Scarlet Thread');
/** what the title means, beside it */
const about = el(
    'p',
    'st-about',
    'The one story running through the whole Bible:',
    el('br', ''),
    "God's plan to rescue His people through Jesus.",
);
/** the title and its meaning, behind everything */
const backdrop = el('div', 'st-backdrop', title, about);
app.append(
    backdrop,
    bar({
        views,
        view: chosen.view,
        pickView,
        timelines: datasets,
        pair: {
            first: chosen.above,
            second: chosen.below,
            way: chosen.way,
        },
        pickPair,
        lenses: {
            timeline: {
                options: flagLenses,
                value: () => chosen.flags,
                pick: pickFlags,
            },
            books: {
                options: textLenses,
                value: () => chosen.lens,
                pick: pickLens,
            },
        },
        questions,
        answers,
        pickAnswer,
        fit: () => move.fit(),
    }),
    overview.node,
    stage,
    library,
);
lay();

steer(canvas, view, move, {
    pick: choose,
    step,
    read: card.read,
    mark: (m) => {
        picked = undefined;
        view.mark(m);
        card.mark(m, flagLenses.find((l) => l.id === chosen.flags)?.title);
    },
});
rebuildWorld();

show('above');
show('below');
move.go(move.now(), 'jump');
