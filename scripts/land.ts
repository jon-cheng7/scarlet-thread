// Cuts Natural Earth's coasts, lakes and rivers down to the lands of the Bible, as svg paths

import { readFile } from 'node:fs/promises';
import type { Land } from '../src/shared/data.ts';
import { flat } from '../src/shared/map.ts';

type Point = [lon: number, lat: number];
type Feature = {
    properties: { name?: string | null; featurecla?: string };
    geometry:
        | { type: 'Polygon' | 'MultiLineString'; coordinates: Point[][] }
        | { type: 'MultiPolygon'; coordinates: Point[][][] };
};

/** the part kept: west, east, south and north */
const box = [-20, 70, 2, 52] as const;
/** how far a line may be straightened, in degrees: less in the Holy Land, seen closer to */
const coarse = 0.01;
const fine = 0.0015;
/** too small to see */
const speck = 0.03;

/** lakes made since */
const modern = new Set([
    'Lake Razazah',
    'Buhayrat ath Tharthar',
    'Lake Hammar',
]);
const rivers = new Set([
    'Nile',
    'Damietta Branch',
    'Rosetta Branch',
    'Tigris',
    'Dicle',
    'Euphrates',
    'Al Furat',
    'Firat',
    'Shatt al Arab',
    'Jordan',
]);

const near = ([lon, lat]: Point): boolean =>
    lon > 33 && lon < 37 && lat > 28 && lat < 35;

const read = async (name: string): Promise<Feature[]> =>
    (
        JSON.parse(
            await readFile(`data/raw/naturalearth/${name}.geojson`, 'utf8'),
        ) as { features: Feature[] }
    ).features;

const linesOf = ({ geometry: g }: Feature): Point[][] =>
    (g.type === 'MultiPolygon' ? g.coordinates.flat() : g.coordinates).filter(
        (l) => l.length > 1,
    );

/** a closed ring cut off at the box's four sides */
const clip = (ring: Point[]): Point[] => {
    let points = ring;
    for (const [axis, edge, keep] of [
        [0, box[0], 1],
        [0, box[1], -1],
        [1, box[2], 1],
        [1, box[3], -1],
    ] as const) {
        const inside = (p: Point): boolean => (p[axis] - edge) * keep >= 0;
        const next: Point[] = [];
        points.forEach((b, i) => {
            const a = points.at(i - 1)!;
            if (inside(a) !== inside(b)) {
                const t = (edge - a[axis]) / (b[axis] - a[axis]);
                next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
            if (inside(b)) next.push(b);
        });
        points = next;
    }
    return points;
};

/** a line with the points dropped that hardly bend it */
const straighten = (line: Point[]): Point[] => {
    const kept = new Set([0, line.length - 1]);
    const todo: [number, number][] = [[0, line.length - 1]];
    while (todo.length) {
        const [i, j] = todo.pop()!;
        const a = line[i]!;
        const b = line[j]!;
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const long = dx * dx + dy * dy;
        let most = 1;
        let at = -1;
        for (let k = i + 1; k < j; k++) {
            const p = line[k]!;
            const along = (p[0] - a[0]) * dx + (p[1] - a[1]) * dy;
            const t = long ? Math.max(0, Math.min(1, along / long)) : 0;
            const off =
                Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) /
                (near(p) ? fine : coarse);
            if (off > most) {
                most = off;
                at = k;
            }
        }
        if (at < 0) continue;
        kept.add(at);
        todo.push([i, at], [at, j]);
    }
    return line.filter((_, i) => kept.has(i));
};

const tiny = (line: Point[]): boolean =>
    ([0, 1] as const).every((axis) => {
        let [low, high] = [Infinity, -Infinity];
        for (const p of line) {
            low = Math.min(low, p[axis]);
            high = Math.max(high, p[axis]);
        }
        return high - low < speck;
    });

const draw = (lines: Point[][], end = ''): string =>
    lines
        .filter((l) => l.length > 1 && !tiny(l))
        .map((l) => {
            let [x, y] = [0, 0];
            const steps = straighten(l).map(([lon, lat], i) => {
                const [nx, ny] = flat(lat, lon);
                const step = `${i ? 'l' : 'M'}${nx - x} ${ny - y}`;
                [x, y] = [nx, ny];
                return step;
            });
            return steps.join('') + end;
        })
        .join('');

export const land = async (): Promise<Omit<Land, 'areas'>> => {
    const [coasts, lakes, streams] = await Promise.all([
        read('land'),
        read('lakes'),
        read('rivers_lake_centerlines'),
    ]);
    const old = lakes.filter(
        ({ properties: p }) =>
            p.featurecla !== 'Reservoir' && !modern.has(p.name ?? ''),
    );
    // through the Sea of Galilee the Jordan isn't seen
    const known = streams.filter(
        ({ properties: p }) =>
            rivers.has(p.name ?? '') &&
            !(p.name === 'Jordan' && p.featurecla !== 'River'),
    );
    const within = ([lon, lat]: Point): boolean =>
        lon > box[0] && lon < box[1] && lat > box[2] && lat < box[3];
    return {
        land: draw(coasts.flatMap(linesOf).map(clip), 'z'),
        lakes: draw(old.flatMap(linesOf).map(clip), 'z'),
        rivers: draw(known.flatMap(linesOf).map((l) => l.filter(within))),
    };
};
