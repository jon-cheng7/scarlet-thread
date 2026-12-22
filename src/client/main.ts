// Starts the site: loads the fonts and the built data, then lays out one of two views, chosen
// in the toolbar: the timeline, of one dataset or two, or the books under a lens's sections

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import './style.css';
import type {
    ExtraBook,
    Book,
    Branch,
    Card,
    Choice,
    Dated,
    Event,
    Lens,
    Path,
    Question,
    Source,
    Span,
    Spot,
    TagView,
    Thread,
} from '../shared/data.ts';
import { defaults, startOf, under } from '../shared/dating.ts';
import { canon, type Lit } from './canon.ts';
import { bar, threaded, type Pair, type Way } from './bar.ts';
import { el } from './dom.ts';
import { guide, type Tour } from './guide.ts';
import { steer, type Way as Arrow } from './input.ts';
import { inspector } from './inspect.ts';
import { load } from './load.ts';
import { lore } from './lore.ts';
import { isIn } from './names.ts';
import { panel, type Following, type Pathed } from './panel.ts';
import { reader } from './reader.ts';
import { spot, story } from './story.ts';
import { scroll, type Strand } from './scroll.ts';
import { pairing } from './pairing.ts';
import { leastOf, type Depth } from './sieve.ts';
import { ways } from './ways.ts';
import { search } from './search.ts';
import { shelving } from './shelf.ts';
import { bookFinder, findRefs } from '../shared/refs.ts';
import { strip } from './strip.ts';
import { fold, place, today, yearLabel } from './ticks.ts';
import {
    timeline,
    type Arc,
    type Line,
    type Milestone,
    type Side,
} from './timeline.ts';
import { fromUrl, mover, spanOf, type View } from './view.ts';

const [
    events,
    books,
    lenses,
    questions,
    tagViews,
    branches,
    paths,
    inspectable,
    spots,
    threads,
    extraBooks,
] = await Promise.all([
    load<Event[]>('events.json'),
    load<Book[]>('books.json'),
    load<Lens<number>[]>('lenses.json'),
    load<Question[]>('dating.json'),
    load<TagView[]>('tags.json'),
    load<Branch[]>('branches.json'),
    load<Path[]>('paths.json'),
    load<Card[]>('cards.json'),
    load<Spot[]>('spots.json'),
    load<Thread[]>('threads.json'),
    load<ExtraBook[]>('extra-books.json'),
    // the canvas can't wait for a font the way text does, so they're loaded first
    document.fonts.load('17px "Newsreader Variable"'),
    document.fonts.load('13px "Inter Variable"'),
]);

/** the people and places with more to read than where they are */
const cards = inspectable.filter((c) => !c.bare);

/** the datasets a timeline can show */
type Dataset = { id: string; title: string; source: Source };
const datasets: Dataset[] = (
    [
        { id: 'history', title: 'The Ancient World', source: 'history' },
        { id: 'church', title: 'The Church', source: 'church' },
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
/** each chosen timeline's own eras, the first's and the second's */
let erasOf: [Era[], Era[]] = [[], []];
/** the eras the bank gathers people and places under: the Bible's, if it's here */
let ages: Era[] = [];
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
 * drawing: the last runs to the end of the last entry of its own timeline, or of its period */
const withEras = (told: Dated[]): Dated[] => {
    const byId = new Map(told.map((e) => [e.id, e]));
    const lastOf = (source: string | undefined): number =>
        Math.max(
            ...told
                .filter((e) => e.source === source)
                .map((e) => (e.when.until ?? e.when.at) + 1),
        );
    const runs = eraViews.map((v) => {
        // the timeline it's of, if any of its entries is here
        const source = v.tags
            .map((t) => byId.get(t.from ?? '')?.source)
            .find(Boolean);
        const starts = v.tags
            .flatMap((t) => {
                if (source && t.at !== undefined)
                    return [{ t, year: t.at, x: place(t.at), stop: undefined }];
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
        const last = lastOf(source);
        return {
            v,
            source,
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
    const [first = [], second = []] = [chosen.above, chosen.below].map((id) => {
        const source = datasets.find((d) => d.id === id)?.source;
        return runs.find((r) => source && r.source === source)?.list ?? [];
    });
    erasOf = [first, second];
    const biblical =
        runs.find((r) => r.v.id === 'biblical-historical')?.list ?? [];
    ages = biblical.length ? biblical : first;
    return told.map((e) => {
        const own = (e.tags ?? []).filter(
            (t) => !eraViews.some((v) => t.startsWith(`${v.id}/`)),
        );
        // the nations around Israel and the church after stay untagged: the eras are the Bible's
        if (e.source === 'history' || e.source === 'church') return e;
        const fallen = biblical
            .filter((r) => r.from <= e.when.at && e.when.at < r.until)
            .map((r) => r.id);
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
    { id: 'knowledge', title: 'Bank' },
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
    lens: params.get('lens') ?? '',
    /** 'catholic' to set the seven more books of a Catholic Bible among the 66 */
    canon: params.get('canon') ?? '',
    /** the lens whose milestones fly on the timeline */
    flags: params.get('flags') ?? '',
    /** how its promises are read, if it reads them more than one way */
    reading: params.get('reading') ?? '',
    /** how far down in importance the timeline shows entries */
    depth: (['key', 'main'].find((d) => d === params.get('depth')) ??
        '') as Depth,
};
// an old address may name none, or the second alone, or one twice
const there = (id: string): boolean => datasets.some((d) => d.id === id);
if (!there(chosen.below)) chosen.below = '';
if (!there(chosen.above)) {
    // empty in the address is none, by choice
    const none = params.get('above') === '';
    chosen.above = chosen.below || (none ? '' : 'mine');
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

/** the years the shown events cover */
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
/** the timeline on a phone, read top to bottom */
const phone = scroll((e) => pick(e));
const view = timeline(canvas);
/** the view the address asks for; without one, it opens on all there is */
const asked = fromUrl();
const move = mover(worldOf(), asked ?? worldOf(), (v) => {
    view.draw(v);
    overview.look(v);
});
/** the canvas on a phone, taken stop to stop */
const guided = guide(move, (e) => {
    view.focus(e);
    pick(e);
});
/** a phone shows the guide, unless the list's been chosen */
let listed = localStorage.getItem('st-listed') === '1';
/** the whole timeline in small */
const overview = strip(move);

const remember = (): void => {
    const url = new URL(location.href);
    // an empty slot stays in the address as empty, so a reload keeps it empty
    for (const [key, value] of Object.entries({ ...chosen, ...answers }))
        url.searchParams.set(key, value);
    const known = chosen.view === 'knowledge' ? knowledge.card() : undefined;
    if (known) url.searchParams.set('card', known);
    else url.searchParams.delete('card');
    history.replaceState(history.state, '', url);
};

/** the story thread being followed */
let following: Path | undefined;
/** a thread's stops among what's shown */
const stopsOf = (p: Path): { e: Dated; says: string }[] => {
    const all = [...shown.above, ...shown.below];
    return p.stops.flatMap(({ at, says }) => {
        const e = all.find((x) => x.id === at);
        return e ? [{ e, says }] : [];
    });
};
/** show the followed thread on the timeline, drawn out from an entry */
const weave = (from?: Dated): void =>
    view.follow(following ? stopsOf(following).map((s) => s.e) : [], from);

/** follow a thread from an entry, or let go of the one followed */
const follow = (p: Path | undefined, e?: Dated): void => {
    if (p === following) return;
    following = p;
    window.dispatchEvent(new CustomEvent(threaded));
    // its stops show whatever the filter
    if (chosen.depth) pour(e);
    else {
        plant();
        weave(e);
        guided.fill(tour());
    }
    relight();
    if (!e) return;
    card.show(e);
    // where the thread's told
    card.node.scrollTop = 0;
};

/** follow a thread from its first stop */
const begin = (p: Path): void => {
    const first = stopsOf(p)[0]?.e;
    if (!first) return;
    follow(p, first);
    travel(first);
};

/** the stop before or after an entry on the followed thread, whether or not it's a stop itself */
const nextStop = (e: Dated, by: 1 | -1): Dated | undefined => {
    if (!following) return undefined;
    const list = stopsOf(following).map((s) => s.e);
    const i = list.findIndex((x) => x.id === e.id);
    if (i >= 0) return list[i + by];
    return by > 0
        ? list.find((x) => spot(x) > spot(e))
        : list.filter((x) => spot(x) < spot(e)).at(-1);
};

/** the part of the timeline the panel leaves open, as a share of it */
const openShare = (): number => {
    const left = card.node.offsetLeft;
    return left > 200 ? left / canvas.clientWidth : 1;
};
/** put the middle of the open part at a place, so many years showing in all */
const centre = (at: number, span: number): void => {
    const mid = at + span * (0.5 - openShare() / 2);
    move.go({ from: mid - span / 2, until: mid + span / 2 });
};

/** pick a stop, gliding to it if it's out of sight */
const travel = (e: Dated): void => {
    view.focus(e);
    pick(e);
    const { from, until } = move.aim();
    const along = (spot(e) - from) / (until - from);
    if (along < 0.04 || along > openShare() - 0.04)
        centre(spot(e), until - from);
};

/** the whole of the followed thread in sight */
const seeThread = (): void => {
    if (!following) return;
    const at = stopsOf(following).map((s) => spot(s.e));
    const [from, until] = [Math.min(...at), Math.max(...at)];
    centre((from + until) / 2, ((until - from) * 1.2) / openShare());
};

/** the threads an entry is on */
const pathsOf = (e: Dated): Pathed[] =>
    paths.flatMap((p) => {
        const list = stopsOf(p);
        const i = list.findIndex((s) => s.e.id === e.id);
        return i < 0 || list.length < 2
            ? []
            : [
                  {
                      title: p.title,
                      at: i + 1,
                      of: list.length,
                      follow: () => follow(p, e),
                  },
              ];
    });

/** the thread followed, as an entry's panel tells it */
const followedFrom = (e: Dated): Following | undefined => {
    if (!following) return undefined;
    const list = stopsOf(following);
    const i = list.findIndex((s) => s.e.id === e.id);
    return {
        title: following.title,
        at: i + 1,
        of: list.length,
        says: list[i]?.says,
        back: nextStop(e, -1),
        on: nextStop(e, 1),
        go: travel,
        whole: seeThread,
        leave: () => follow(undefined, e),
    };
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
            paths: pathsOf(e).filter((p) => p.title !== following?.title),
            following: followedFrom(e),
            parts: all
                .filter((x) => x.partOf === e.id)
                .sort((a, b) => spot(a) - spot(b)),
        };
    },
    (e) => visit(e),
    (id) =>
        [...shown.above, ...shown.below]
            .filter((e) => inspectable.some((c) => c.id === id && isIn(c, e)))
            .sort((a, b) => spot(a) - spot(b)),
    inspectable,
    spots,
);
const pick = (e: Dated | undefined): void => {
    picked = e?.id;
    // letting go of the entry lets go of the thread, and so does picking one that's not on it
    if (!e || !following?.stops.some((s) => s.at === e.id)) follow(undefined);
    // one the filter hides comes in while it's picked, and goes again after
    if (e ? !through.has(e.id) || (guest && guest !== e.id) : guest) pour();
    view.mark(undefined);
    view.markArc(undefined);
    card.show(e);
    phone.mark(e?.id);
    guided.mark(e);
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

/** the arrows, with an event picked: along the thread, if one's followed; or else left and right along its row, in time, with open
 * collections' parts among them and shut ones passed over whole; down to a collection's first
 * part, zooming in to open it if it's shut, and up back to its collection. Without a pick they
 * pan as ever */
const step = (way: Arrow): boolean => {
    const all = [...shown.above, ...shown.below];
    const e = picked ? all.find((x) => x.id === picked) : undefined;
    if (!e) return false;
    if (following && (way === 'left' || way === 'right')) {
        const stop = nextStop(e, way === 'right' ? 1 : -1);
        if (stop) travel(stop);
        return true;
    }
    const side = seen(shown.above.includes(e) ? 'above' : 'below');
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
/** the ids of those the filter lets through */
let through = new Set<string>();
/** the picked entry's id, when only the pick lets it through */
let guest: string | undefined;

/** what a slot shows past the filter */
const seen = (side: Side): Dated[] =>
    shown[side].filter((e) => through.has(e.id));

/** let entries through by importance, and whatever's picked, followed or a milestone. A
 * collection comes with any part of it */
const sift = (): void => {
    const all = [...new Set([...shown.above, ...shown.below])];
    const byId = new Map(all.map((e) => [e.id, e]));
    const wanted = new Set(
        following
            ? following.stops.map((s) => s.at)
            : flagLens()?.flags?.map((f) => f.at),
    );
    const open = new Set<string>();
    const admit = (e: Dated | undefined): void => {
        for (let x = e; x && !open.has(x.id); x = byId.get(x.partOf ?? ''))
            open.add(x.id);
    };
    for (const e of all)
        if (e.rank <= leastOf[chosen.depth] || wanted.has(e.id)) admit(e);
    guest = picked && !open.has(picked) ? picked : undefined;
    if (guest) admit(byId.get(guest));
    through = open;
    // a collection with every part of it hidden has nothing to open into
    const bare = new Set(all.flatMap((e) => e.partOf ?? []));
    for (const e of all) if (e.partOf && open.has(e.id)) bare.delete(e.partOf);
    view.hold(bare);
};

/** show what the filter lets through now, the entries themselves unchanged; a followed thread
 * is drawn out from one of its stops */
const pour = (from?: Dated): void => {
    sift();
    for (const side of ['above', 'below'] as const)
        view.fill(side, seen(side), linesOf(side));
    plant();
    weave(from);
    guided.fill(tour());
    outline(worldOf());
    const e = picked
        ? [...shown.above, ...shown.below].find((x) => x.id === picked)
        : undefined;
    if (e) view.focus(e);
};

/** each chosen timeline and what it shows, for the phone's tabs */
const strandsOf = (): Strand[] => {
    const all = [...new Set([...shown.above, ...shown.below])];
    return [chosen.above, chosen.below].flatMap((id) => {
        const d = datasets.find((x) => x.id === id);
        return d
            ? [
                  {
                      id,
                      title: d.title,
                      entries: all.filter((e) => e.source === d.source),
                  },
              ]
            : [];
    });
};

/** the guide's stops: the followed thread's, or else the key moments not inside a collection */
const tour = (): Tour => {
    if (following)
        return {
            title: following.title,
            stops: stopsOf(following).map((s) => s.e),
        };
    const all = [...new Set([...shown.above, ...shown.below])];
    return {
        title: 'Key moments',
        stops: all
            .filter((e) => e.rank <= 1 && !e.partOf && through.has(e.id))
            .sort((a, b) => spot(a) - spot(b)),
    };
};

/** the chosen lens's promises kept, each with its arc and its covenant's name */
let kept = new Map<string, { t: Thread; arc: Arc; title: string }>();

/** tell of a promise kept, lighting its arc */
const tellKept = (id: string): void => {
    const k = kept.get(id);
    if (!k) return;
    const a = k.arc;
    picked = undefined;
    view.focus(undefined);
    view.mark(undefined);
    view.markArc(a);
    card.keep({
        id,
        title: k.t.label ?? k.title,
        covenant: k.title,
        note: k.t.note,
        from: a.from,
        to: a.to,
        verses: k.t.verses ?? [],
        cite: k.t.cite ?? [],
    });
};

/** fly the chosen lens's milestones, each at its entry if it's shown */
/** the milestones flying now */
let flying: Milestone[] = [];

const plant = (): void => {
    const all = [...shown.above, ...shown.below];
    const lens = flagLens();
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
    // a followed thread has the scarlet to itself
    view.flag(following ? [] : flown);
    flying = flown;
    kept = new Map(
        (following ? [] : threads).flatMap((t) => {
            const f = lens?.flags?.find((x) => x.id === t.covenant);
            if (t.reading && t.reading !== reading()) return [];
            const from = all.find((x) => x.id === t.from);
            const to = t.yet ? undefined : all.find((x) => x.id === t.to);
            const ends = [from, to].every((x) => !x || through.has(x.id));
            return f?.at && from && (t.yet || to) && ends
                ? [
                      [
                          t.id,
                          {
                              t,
                              arc: {
                                  id: t.id,
                                  from,
                                  to,
                                  key: f.at,
                                  title: t.label,
                              },
                              title: f.title,
                          },
                      ],
                  ]
                : [];
        }),
    );
    view.arcs([...kept.values()].map((k) => k.arc));
    view.unfade(following ? [] : (lens?.unfaded ?? []));
    // a followed thread hides the promises, however they're read
    readings.tell(following ? [] : readingsOf(), reading());
    overview.mark(
        following
            ? stopsOf(following).map((s) => spot(s.e))
            : flown.flatMap((m) => (m.e ? [spot(m.e)] : [])),
    );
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

const merged = (): boolean => !!chosen.below && chosen.way === 'together';
/** a merged timeline's colour: by its order among them all, so a swap leaves it be */
const hueOf = (side: Side): 0 | 1 =>
    turned(chosen) === (side === 'above') ? 1 : 0;
/** whether the upper of two comes later among them all */
const turned = ({ above, below }: { above: string; below: string }): boolean =>
    datasets.findIndex((d) => d.id === above) >
    datasets.findIndex((d) => d.id === below);

const show = (side: Side): void => {
    shown[side] = slotted()[side];
    sift();
    view.fill(side, seen(side), linesOf(side));
    // two timelines' eras keep each to its own side
    view.eras(
        erasOf.flatMap((list, i) =>
            list.map((r) => ({
                title: r.title,
                from: r.start,
                until: r.end,
                side: chosen.below ? (i ? 1 : -1) : undefined,
                hue: merged() ? hueOf(i ? 'below' : 'above') : undefined,
            })),
        ),
    );
    plant();
    weave();
    phone.fill(strandsOf());
    guided.fill(tour());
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

/** the whole timeline in small, as filtered */
const outline = (world: View): void => {
    const slots = slotted();
    const [above, below] = [slots.above, slots.below].map((list) =>
        list.filter((e) => through.has(e.id)),
    ) as [Dated[], Dated[]];
    overview.fill({
        world,
        rows: chosen.below
            ? (['above', 'below'] as const).map((side, i) => {
                  const source = datasets.find(
                      (d) => d.id === chosen[side],
                  )?.source;
                  return {
                      // merged, they're all on one side
                      events: [...above, ...below].filter(
                          (e) => e.source === source,
                      ),
                      eras: erasOf[i]!,
                      hue: merged()
                          ? (['--st-first', '--st-second'] as const)[
                                hueOf(side)
                            ]
                          : undefined,
                  };
              })
            : [{ events: above, eras: erasOf[0] }],
    });
};

const rebuildWorld = (): void => {
    const start = beginning();
    view.begin(start);
    const world = worldOf();
    outline(world);
    move.reworld(world, start !== undefined);
};

/** merged, each entry in its timeline's colour */
const colour = (): void => {
    const ofPair = [chosen.above, chosen.below].map(
        (id) => datasets.find((d) => d.id === id)?.source,
    );
    view.tint(
        merged()
            ? (e) =>
                  e.source === ofPair[0]
                      ? hueOf('above')
                      : e.source === ofPair[1]
                        ? hueOf('below')
                        : undefined
            : undefined,
    );
};

/** lay out both sides afresh: the folds hang on what both show */
const refill = (): void => {
    colour();
    show('above');
    show('below');
    rebuildWorld();
    // the lenses and threads to be had follow what's shown
    toolbar.retell();
};

const pickPair = ({ first, second, way }: Pair): void => {
    const bare = !chosen.above;
    chosen.above = first;
    chosen.below = second;
    chosen.way = way;
    corner.tell({ first, second, way });
    remember();
    refill();
    // a thread with no stops left to follow is let go
    if (following && stopsOf(following).length < 2) follow(undefined);
    // from none, there was nothing to keep in view
    if (bare && first) move.fit();
};

/** the reader the books view opens a chapter in */
const leaf = reader(books, card.motion, () => {});

/** a thread to light across the books: each stop's passages, the ones its words quote first */
const litOf = (p: Path): Lit => {
    const find = bookFinder(books);
    return {
        title: p.title,
        about: p.about,
        stops: p.stops.flatMap((stop) => {
            const e = events.find((x) => x.id === stop.at);
            if (!e) return [];
            const told = e.verses ?? [];
            const quoted = findRefs(stop.says, find).map((f) => f.span);
            return [
                {
                    title: e.title,
                    says: stop.says,
                    // with none quoted, where it's mainly told
                    quoted: quoted.length ? quoted : told.slice(0, 1),
                    also: told,
                },
            ];
        }),
    };
};
/** the thread the books are lit with */
let lighted: Path | undefined;
const shelved = (): HTMLElement =>
    canon(
        books,
        textLenses.find((l) => l.id === chosen.lens),
        leaf.read,
        lighted && litOf(lighted),
        chosen.canon === 'catholic' ? extraBooks : [],
    );
let shelf = shelved();
/** the books and their reader */
const library = el(
    'div',
    'st-library',
    shelf,
    shelving(chosen.canon === 'catholic', (on) => {
        chosen.canon = on ? 'catholic' : '';
        remember();
        restock();
    }),
    leaf.node,
);

/** the people and places */
const knowledge = lore({
    cards,
    spots,
    books,
    entries: () =>
        [
            ...new Map(
                [...shown.above, ...shown.below].map((e) => [e.id, e]),
            ).values(),
        ].sort((a, b) => spot(a) - spot(b)),
    eras: () => ages,
    read: leaf.read,
    go: (turn, inward) => {
        leave(inward);
        turn();
        remember();
    },
    out: () => {
        if (!(history.state as Left | null)?.in) return false;
        history.back();
        return true;
    },
    visit: (e) => {
        toolbar.turn('timeline');
        // once the timeline has its size back
        requestAnimationFrame(() => requestAnimationFrame(() => visit(e)));
    },
});

/** show the chosen view */
const lay = (): void => {
    const known = chosen.view === 'knowledge';
    const onTimeline = !known && chosen.view !== 'books';
    stage.hidden = overview.node.hidden = backdrop.hidden = !onTimeline;
    library.hidden = onTimeline || known;
    knowledge.node.hidden = !known;
    // the one reader, in whichever of them is out
    const home = known ? knowledge.node : library;
    if (!onTimeline && leaf.node.parentElement !== home) home.append(leaf.node);
    if (onTimeline) leaf.shut();
    if (known) knowledge.fill();
    // one with nowhere to go on the timelines shown was only for the books
    if (onTimeline && following && stopsOf(following).length < 2)
        follow(undefined);
    relight();
};

const pickAnswer = (question: string, id: string): void => {
    answers[question] = id;
    remember();
    refill();
};

/** whether a lens's milestones fly from anything on the timelines shown */
const usable = (id: string): boolean => {
    const here = new Set([...shown.above, ...shown.below].map((e) => e.id));
    return !!flagLenses
        .find((l) => l.id === id)
        ?.flags?.some((f) => f.at && here.has(f.at));
};
/** the milestones' lens, if it has anything to show */
const flagLens = (): Lens<number> | undefined =>
    usable(chosen.flags)
        ? flagLenses.find((l) => l.id === chosen.flags)
        : undefined;

const pickFlags = (id: string): void => {
    chosen.flags = id;
    remember();
    if (chosen.depth) pour();
    else plant();
};

/** the ways the milestones' lens reads its promises, and the one chosen: its first unless
 * another of them is */
const readingsOf = (): { id: string; title: string }[] =>
    flagLens()?.readings ?? [];
const reading = (): string => {
    const all = readingsOf();
    return all.find((r) => r.id === chosen.reading)?.id ?? all[0]?.id ?? '';
};
const pickReading = (id: string): void => {
    chosen.reading = id;
    remember();
    if (chosen.depth) pour();
    else plant();
};

/** a step of the browser's history: its key, and whether it's a card's page come to from them all */
type Left = { key: number; in: boolean };
/** how a page was when it was left */
type Was = {
    view: string;
    card: string | undefined;
    top: number;
    reading: (() => void) | undefined;
    picked: string | undefined;
    following: Path | undefined;
    panel: number;
    span: View;
};
const pages = new Map<number, Was>();
let page = (history.state as Left | null)?.key ?? Math.random();
history.replaceState(
    { in: false, ...(history.state as Left | null), key: page } satisfies Left,
    '',
);

const keep = (): void => {
    const known = chosen.view === 'knowledge';
    pages.set(page, {
        view: chosen.view,
        card: knowledge.card(),
        top: known ? knowledge.top() : shelf.scrollTop,
        reading: leaf.place(),
        picked,
        following,
        panel: card.node.scrollTop,
        span: move.aim(),
    });
};

/** about to turn to another page: Back returns to this one, as it is now */
const leave = (inward = false): void => {
    keep();
    page = Math.random();
    history.pushState({ key: page, in: inward } satisfies Left, '');
};

/** going back or on, so the page turned to is already in the history */
let returning = false;

window.addEventListener('popstate', (e) => {
    keep();
    page = (e.state as Left | null)?.key ?? Math.random();
    // after a reload there's only the address to go by
    const was = pages.get(page);
    const asked = new URLSearchParams(location.search);
    const id = was?.view ?? asked.get('view') ?? 'timeline';
    const span = was?.span ?? fromUrl();
    if (id === 'knowledge')
        knowledge.show(was ? was.card : (asked.get('card') ?? undefined));
    if (id !== chosen.view) {
        returning = true;
        toolbar.turn(id);
        returning = false;
    } else remember();
    if (id !== 'timeline') {
        if (id === 'knowledge') knowledge.scroll(was?.top ?? 0);
        else shelf.scrollTop = was?.top ?? 0;
        if (was?.reading) was.reading();
        else leaf.shut();
        return;
    }
    // once the timeline has its size back
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            if (chosen.view !== 'timeline') return;
            if (span) move.go(span, 'jump');
            if (!was) return;
            if (picked !== was.picked || following !== was.following) {
                const e = [...shown.above, ...shown.below].find(
                    (x) => x.id === was.picked,
                );
                view.focus(e);
                pick(e);
                if (e) follow(was.following, e);
            }
            card.node.scrollTop = was.panel;
        }),
    );
});

/** when the view was last switched, as turning the wheel on past one doesn't count as going there */
let switched = -Infinity;

const pickView = (id: string): void => {
    if (!returning) {
        const now = performance.now();
        if (now - switched > 800) leave();
        switched = now;
    }
    chosen.view = id;
    remember();
    lay();
};

const pickLens = (id: string): void => {
    chosen.lens = id;
    remember();
    reshelve();
};
/** set the books out afresh */
const reshelve = (): void => {
    const next = shelved();
    shelf.replaceWith(next);
    shelf = next;
};
/** the books set out afresh, scrolled as they were */
const restock = (): void => {
    const top = shelf.scrollTop;
    reshelve();
    shelf.scrollTop = top;
};
/** light the thread followed across the books, once they're out */
const relight = (): void => {
    if (chosen.view !== 'books' || lighted === following) return;
    lighted = following;
    restock();
};
/** on the books, choosing a thread only lights it: no stop is picked */
const light = (p: Path): void => {
    view.focus(undefined);
    pick(undefined);
    follow(p);
};

/** how two timelines share the line, on the background at its corner */
const corner = pairing(
    (id) => datasets.find((d) => d.id === id)?.title ?? '',
    (pair) => turned({ above: pair.first, below: pair.second }),
    (pair) => toolbar.arrange(pair),
);
corner.tell({ first: chosen.above, second: chosen.below, way: chosen.way });
/** how the lens reads its promises, under it */
const readings = ways((id) => pickReading(id));
const stage = el(
    'div',
    'st-stage',
    phone.node,
    canvas,
    el('div', 'st-corner', corner.node, readings.node),
    guided.node,
    card.node,
    card.thread,
    card.tab,
    card.reader,
);
stage.classList.toggle('st-guided', !listed);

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
const toolbar = bar({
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
            options: flagLenses.map(({ id, title }) => ({ id, title })),
            value: () => flagLens()?.id ?? '',
            usable,
            pick: pickFlags,
        },
        books: {
            options: textLenses,
            none: 'in order',
            value: () => chosen.lens,
            pick: pickLens,
        },
    },
    reading: {
        options: flagLenses
            .flatMap((l) => l.readings ?? [])
            .filter((r, i, all) => all.findIndex((x) => x.id === r.id) === i),
        shown: () => readingsOf().length > 1,
        value: reading,
        pick: pickReading,
    },
    questions,
    answers,
    pickAnswer,
    sifting: {
        value: () => chosen.depth,
        pick: (d) => {
            chosen.depth = d;
            remember();
            pour();
        },
    },
    threads: () =>
        paths.flatMap((p) => {
            // the books have every stop, whatever the timeline shows
            const onBooks = chosen.view === 'books';
            const stops = onBooks ? p.stops.length : stopsOf(p).length;
            return stops < 2
                ? []
                : [
                      {
                          title: p.title,
                          about: p.about,
                          stops,
                          on: p === following,
                          begin: () => (onBooks ? light(p) : begin(p)),
                      },
                  ];
        }),
    unthread: () => {
        const all = [...shown.above, ...shown.below];
        follow(
            undefined,
            all.find((x) => x.id === picked),
        );
    },
    bible: () => (chosen.view === 'timeline' ? card.bible() : leaf.toggle()),
    bibles: [card.reader, leaf.node],
    find: () => finder.open(),
    guided: {
        on: () => !listed,
        flip: () => {
            listed = !listed;
            localStorage.setItem('st-listed', listed ? '1' : '0');
            stage.classList.toggle('st-guided', !listed);
        },
    },
});
/** a person or place: told of beside the timeline, or on its own page in the bank */
function openCard(c: Card): void {
    if (chosen.view === 'timeline') return card.tell(c);
    // no page of its own, so it's told of beside the timeline
    if (c.bare) {
        toolbar.turn('timeline');
        requestAnimationFrame(() => requestAnimationFrame(() => card.tell(c)));
        return;
    }
    if (chosen.view === 'knowledge') return knowledge.open(c);
    toolbar.turn('knowledge');
    knowledge.show(c.id);
    remember();
}

/** to the timeline with this one in, then whatever's next once it's laid out */
const onTimeline = (source: string | undefined, then: () => void): void => {
    const d = datasets.find((x) => x.source === source);
    if (d) toolbar.include(d.id);
    if (chosen.view !== 'timeline') toolbar.turn('timeline');
    requestAnimationFrame(() => requestAnimationFrame(then));
};
const sourceOf = (id: string | undefined): string | undefined =>
    events.find((e) => e.id === id)?.source;
/** under the milestones' lens, read this way if it says */
const lensTo = (id: string, way?: string): void => {
    chosen.flags = id;
    if (way) chosen.reading = way;
    remember();
    if (chosen.depth) pour();
    else plant();
    toolbar.retell();
};
/** the timelines' own entries, with their years under the chosen answers */
const ownEvents = events.filter((e) => e.source !== 'theographic');

const finder = search({
    books,
    read: (span) =>
        chosen.view === 'books' ? leaf.read(span) : card.read(span),
    kinds: [
        {
            title: 'Events',
            items: () => {
                const years = new Map(
                    under(ownEvents, questions, answers).map((e) => [
                        e.id,
                        e.when.at,
                    ]),
                );
                return ownEvents.map((e) => {
                    const at = years.get(e.id);
                    return {
                        title: e.title,
                        about: [
                            datasets.find((d) => d.source === e.source)?.title,
                            at === undefined ? undefined : yearLabel(at),
                        ]
                            .filter(Boolean)
                            .join(' · '),
                        go: () =>
                            onTimeline(e.source, () => {
                                const x = [...shown.above, ...shown.below].find(
                                    (y) => y.id === e.id,
                                );
                                if (x) visit(x);
                            }),
                    };
                });
            },
        },
        {
            title: 'People and places',
            items: () =>
                inspectable.map((c) => ({
                    title: c.title,
                    names: c.names,
                    about: c.is,
                    go: () => openCard(c),
                })),
        },
        {
            title: 'Milestones',
            items: () =>
                flagLenses.flatMap((l) =>
                    (l.flags ?? []).map((f) => ({
                        title: f.title,
                        about: `${l.title} lens`,
                        go: () =>
                            onTimeline(sourceOf(f.at), () => {
                                lensTo(l.id);
                                const m = flying.find(
                                    (x) => x.flag?.id === f.id,
                                );
                                if (m) markFlag(m);
                            }),
                    })),
                ),
        },
        {
            title: 'Promises',
            items: () =>
                threads.flatMap((t) => {
                    const l = flagLenses.find((x) =>
                        x.flags?.some((f) => f.id === t.covenant),
                    );
                    return l && t.label
                        ? [
                              {
                                  title: t.label,
                                  about: l.flags?.find(
                                      (f) => f.id === t.covenant,
                                  )?.title,
                                  go: () =>
                                      onTimeline(sourceOf(t.from), () => {
                                          lensTo(l.id, t.reading);
                                          tellKept(t.id);
                                      }),
                              },
                          ]
                        : [];
                }),
        },
        {
            title: 'Threads',
            items: () =>
                paths.map((p) => ({
                    title: p.title,
                    about: p.about,
                    go: () =>
                        onTimeline(sourceOf(p.stops[0]?.at), () => begin(p)),
                })),
        },
    ],
});

app.append(
    backdrop,
    toolbar.node,
    overview.node,
    stage,
    library,
    knowledge.node,
    toolbar.dock,
    inspector({
        cards: inspectable,
        tags: () => (chosen.view === 'timeline' ? card.tags() : new Set()),
        now: () => (chosen.view === 'knowledge' ? knowledge.card() : undefined),
        open: openCard,
    }),
    finder.node,
);
lay();

// on the bank the keys aren't the timeline's, and Escape goes back
window.addEventListener(
    'keydown',
    (e) => {
        if (
            knowledge.node.hidden ||
            e.target instanceof HTMLInputElement ||
            (e.target instanceof Element && e.target.closest('.st-bar'))
        )
            return;
        e.stopImmediatePropagation();
        if (e.key === 'Escape') knowledge.back();
    },
    true,
);

/** open a milestone's panel, its promises listed, and keep it lit */
const markFlag = (m: Milestone): void => {
    picked = undefined;
    view.markArc(undefined);
    view.mark(m);
    card.mark(
        m,
        flagLens()?.title,
        [...kept.values()]
            .filter((k) => k.t.covenant === m.flag?.id)
            .map((k) => ({
                title: k.t.label ?? k.title,
                to: k.arc.to,
                open: () => tellKept(k.arc.id),
            })),
    );
};

steer(canvas, view, move, {
    pick: choose,
    step,
    read: card.read,
    keep: (a) => tellKept(a.id),
    mark: markFlag,
});
rebuildWorld();

colour();
show('above');
show('below');
// only now is it known what the filter lets through
outline(worldOf());
toolbar.retell();
move.go(asked ?? worldOf(), 'jump');
if (!knowledge.node.hidden) {
    knowledge.fill();
    knowledge.show(params.get('card') ?? undefined);
}
