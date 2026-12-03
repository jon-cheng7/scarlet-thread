// Starts the site: loads the fonts and the built data, then lays out the timeline,
// with a dataset in each slot, chosen in the header

import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import './style.css';
import type { Event, Source } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { steer } from './input.ts';
import { timeline, type Side } from './timeline.ts';
import { fromUrl, mover, type View } from './view.ts';

const load = async <T>(name: string): Promise<T> => {
    const res = await fetch(`/data/${name}`);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return (await res.json()) as T;
};

const [events] = await Promise.all([
    load<Event[]>('events.json'),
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

const eventsOf = (id: string): Event[] => {
    const source = datasets.find((d) => d.id === id)?.source;
    return source ? events.filter((e) => e.source === source) : [];
};

const params = new URLSearchParams(location.search);
const chosen = {
    above: params.get('above') ?? 'history',
    below: params.get('below') ?? '',
};

/** everything in the chosen datasets, with a little room either side */
const worldOf = (): View => {
    const shown = [...eventsOf(chosen.above), ...eventsOf(chosen.below)];
    const years = shown.flatMap((e) => [
        e.when.earliest ?? e.when.at,
        e.when.latest ?? e.when.until ?? e.when.at,
    ]);
    if (!years.length) return { from: -1000, until: 100 };
    const from = Math.min(...years);
    const until = Math.max(...years);
    const room = (until - from) * 0.04;
    return { from: from - room, until: until + room };
};

const canvas = el('canvas', 'st-timeline');
const view = timeline(canvas);
const move = mover(worldOf(), fromUrl() ?? worldOf(), view.draw);
const centre = (): number => (move.now().from + move.now().until) / 2;

const remember = (): void => {
    const url = new URL(location.href);
    // an empty slot stays in the address as empty, so a reload keeps it empty
    for (const [key, value] of Object.entries(chosen))
        url.searchParams.set(key, value);
    history.replaceState(null, '', url);
};

/** a labelled dropdown; an empty value means none */
const picker = (
    label: string,
    options: { id: string; title: string }[],
    value: string,
    onPick: (id: string) => void,
): HTMLLabelElement => {
    const select = el(
        'select',
        'st-select',
        el('option', '', '—'),
        ...options.map((o) => el('option', '', o.title)),
    );
    select.options[0]!.value = '';
    options.forEach((o, i) => (select.options[i + 1]!.value = o.id));
    select.value = value;
    select.addEventListener('change', () => onPick(select.value));
    return el('label', 'st-pick', el('span', 'st-pick-label', label), select);
};

const show = (side: Side): void => view.fill(side, eventsOf(chosen[side]));

const rebuildWorld = (): void => move.reworld(worldOf());

const pickSlot = (side: Side) => (id: string) => {
    chosen[side] = id;
    show(side);
    remember();
    rebuildWorld();
};

const app = document.getElementById('st-app')!;
app.append(
    el(
        'header',
        'st-head',
        el('h1', 'st-title', 'Scarlet Thread'),
        el(
            'div',
            'st-picks',
            picker('Above', datasets, chosen.above, pickSlot('above')),
            picker('Below', datasets, chosen.below, pickSlot('below')),
        ),
        el(
            'nav',
            'st-zoom',
            button('−', () => move.zoom(1.6, centre())),
            button('+', () => move.zoom(1 / 1.6, centre())),
            button('All', () => move.fit()),
        ),
    ),
    canvas,
);

steer(canvas, view, move);

show('above');
show('below');
move.go(move.now(), false);
