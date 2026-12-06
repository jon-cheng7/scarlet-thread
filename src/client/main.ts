// Starts the site: loads the fonts and the built data, then lays out one of two views, chosen
// in the header: the timeline, with a dataset in each slot, or the books under a lens's sections

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import './style.css';
import type {
    Book,
    Choice,
    Dated,
    Event,
    Lens,
    Question,
    Source,
} from '../shared/data.ts';
import { defaults, startOf, under } from '../shared/dating.ts';
import { canon } from './canon.ts';
import { button, el } from './dom.ts';
import { steer } from './input.ts';
import { load } from './load.ts';
import { place } from './ticks.ts';
import { timeline, type Side } from './timeline.ts';
import { fromUrl, mover, spanOf, type View } from './view.ts';

const [events, books, lenses, questions] = await Promise.all([
    load<Event[]>('events.json'),
    load<Book[]>('books.json'),
    load<Lens<number>[]>('lenses.json'),
    load<Question[]>('dating.json'),
    // the canvas can't wait for a font the way text does, so they're loaded first
    document.fonts.load('17px "Newsreader Variable"'),
    document.fonts.load('13px "Inter Variable"'),
]);

/** the datasets a slot can show */
type Dataset = { id: string; title: string; source: Source };
const datasets: Dataset[] = (
    [
        { id: 'history', title: 'History', source: 'history' },
        { id: 'bible', title: 'Bible', source: 'theographic' },
        { id: 'mine', title: 'My entries', source: 'mine' },
    ] satisfies Dataset[]
).filter((d) => events.some((e) => e.source === d.source));

/** a dataset's events, dated under the chosen answers */
const eventsOf = (id: string): Dated[] => {
    const source = datasets.find((d) => d.id === id)?.source;
    return source
        ? under(
              events.filter((e) => e.source === source),
              questions,
              answers,
          )
        : [];
};

const views = [
    { id: 'timeline', title: 'Timeline' },
    { id: 'books', title: 'Books' },
];
/** the lenses the books view can show: those over the text */
const textLenses = lenses.filter((l) => l.over === 'text');

const params = new URLSearchParams(location.search);
const chosen = {
    view: params.get('view') ?? 'timeline',
    above: params.get('above') ?? 'mine',
    below: params.get('below') ?? '',
    lens: params.get('lens') ?? textLenses[0]?.id ?? '',
};
/** the answer to each dating question; the Historical-Critical ones unless the address says */
const answers: Choice = defaults(questions);
for (const q of questions) {
    const a = params.get(q.id);
    if (a && q.answers.some((x) => x.id === a)) answers[q.id] = a;
}

const worldOf = (): View =>
    spanOf([...eventsOf(chosen.above), ...eventsOf(chosen.below)]);

const canvas = el('canvas', 'st-timeline');
const view = timeline(canvas);
const move = mover(worldOf(), fromUrl() ?? worldOf(), view.draw);
const centre = (): number => (move.now().from + move.now().until) / 2;

const remember = (): void => {
    const url = new URL(location.href);
    // an empty slot stays in the address as empty, so a reload keeps it empty
    for (const [key, value] of Object.entries({ ...chosen, ...answers }))
        url.searchParams.set(key, value);
    history.replaceState(null, '', url);
};

/** a labelled dropdown; with `none`, an empty value means none */
const picker = (
    label: string,
    options: { id: string; title: string }[],
    value: string,
    onPick: (id: string) => void,
    none = true,
): HTMLLabelElement => {
    const all = none ? [{ id: '', title: '—' }, ...options] : options;
    const select = el(
        'select',
        'st-select',
        ...all.map((o) => el('option', '', o.title)),
    );
    all.forEach((o, i) => (select.options[i]!.value = o.id));
    select.value = value;
    select.addEventListener('change', () => onPick(select.value));
    return el('label', 'st-pick', el('span', 'st-pick-label', label), select);
};

const show = (side: Side): void => view.fill(side, eventsOf(chosen[side]));

/** where time begins under the chosen answers, if one says: creation, for a young earth */
const beginning = (): number | undefined => {
    const id = startOf(questions, answers);
    const e = id && under(events, questions, answers).find((x) => x.id === id);
    return e ? place(e.when.at) : undefined;
};

const rebuildWorld = (): void => {
    const start = beginning();
    view.begin(start);
    move.reworld(worldOf(), start !== undefined);
};

const pickSlot = (side: Side) => (id: string) => {
    chosen[side] = id;
    show(side);
    remember();
    rebuildWorld();
};

let shelf = canon(
    books,
    textLenses.find((l) => l.id === chosen.lens),
);

const picks = el('div', 'st-picks');
const zoom = el(
    'nav',
    'st-zoom',
    button('−', () => move.zoom(1.6, centre())),
    button('+', () => move.zoom(1 / 1.6, centre())),
    button('All', () => move.fit()),
);

/** show the chosen view, with the header pickers that go with it */
const lay = (): void => {
    const onTimeline = chosen.view !== 'books';
    picks.replaceChildren(
        picker('View', views, chosen.view, pickView, false),
        ...(onTimeline
            ? [
                  picker('Above', datasets, chosen.above, pickSlot('above')),
                  picker('Below', datasets, chosen.below, pickSlot('below')),
                  ...questions.map((q) =>
                      picker(
                          q.title,
                          q.answers,
                          answers[q.id] ?? '',
                          pickAnswer(q.id),
                          false,
                      ),
                  ),
              ]
            : [picker('Lens', textLenses, chosen.lens, pickLens)]),
    );
    canvas.hidden = !onTimeline;
    zoom.hidden = !onTimeline;
    shelf.hidden = onTimeline;
};

const pickAnswer =
    (question: string) =>
    (id: string): void => {
        answers[question] = id;
        remember();
        show('above');
        show('below');
        rebuildWorld();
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
    );
    shelf.replaceWith(next);
    shelf = next;
    lay();
};

const app = document.getElementById('st-app')!;
app.append(
    el(
        'header',
        'st-head',
        el('h1', 'st-title', 'Scarlet Thread'),
        picks,
        zoom,
    ),
    canvas,
    shelf,
);
lay();

steer(canvas, view, move);
rebuildWorld();

show('above');
show('below');
move.go(move.now(), false);
