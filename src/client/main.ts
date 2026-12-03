// Starts the site: loads the font and the built data, then lays out the timeline.
// For now it shows only the history source, to try the timeline on dates historians agree on

import '@fontsource-variable/newsreader/opsz.css';
import './style.css';
import type { Event, Lens } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { steer } from './input.ts';
import { timeline } from './timeline.ts';
import { fromUrl, mover, type View } from './view.ts';

const load = async <T>(name: string): Promise<T> => {
    const res = await fetch(`/data/${name}`);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    return (await res.json()) as T;
};

const [allEvents, allLenses] = await Promise.all([
    load<Event[]>('events.json'),
    load<Lens<number>[]>('lenses.json'),
    // the canvas can't wait for a font the way text does, so it's loaded first
    document.fonts.load('15px "Newsreader Variable"'),
]);
const events = allEvents.filter((e) => e.source === 'history');
const lenses = allLenses.filter((l) => l.source === 'history');

/** everything there is, with a little room either side */
const world = ((): View => {
    const years = [
        ...events.flatMap((e) => [
            e.when.earliest ?? e.when.at,
            e.when.latest ?? e.when.until ?? e.when.at,
        ]),
        ...lenses.flatMap((l) => l.ranges.flatMap((r) => [r.from, r.until])),
    ];
    const from = Math.min(...years);
    const until = Math.max(...years);
    const room = (until - from) * 0.04;
    return { from: from - room, until: until + room };
})();

const canvas = el('canvas', 'st-timeline');
const app = document.getElementById('st-app')!;
const view = timeline(canvas, events, lenses);
const move = mover(world, fromUrl() ?? world, view.draw);
const centre = (): number => (move.now().from + move.now().until) / 2;

app.append(
    el(
        'header',
        'st-head',
        el('h1', 'st-title', 'Scarlet Thread'),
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
move.go(move.now(), false);
