// The Bible's regions as OpenBible.info draws them, made soft washes for the maps: shapes inside
// shapes, laid over each other to deepen where more of its atlases agree

import { readFile } from 'node:fs/promises';
import { flat } from '../src/shared/map.ts';

/** the commit they're taken from; moved on purpose, never left floating */
const commit = '7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f';

/** each region, and its id there. Those with no shape, several, or an empire's are left out */
const shapes: Record<string, string> = {
    achaia: 'aef4242',
    ammon: 'a6046fa',
    'aram-naharaim': 'a43f60f',
    ararat: 'ab89be9',
    assyria: 'a3d1321',
    'canaan-272': 'a581f0c',
    edom: 'a2735ff',
    egypt: 'af301ca',
    ethiopia: 'ab45bd3',
    galatia: 'a0f440a',
    galilee: 'a9cf1e8',
    geshur: 'af6c325',
    gilead: 'ae73b90',
    goshen: 'a60f092',
    greece: 'a4492a0',
    judea: 'a149f13',
    lebanon: 'a730058',
    macedonia: 'a69e1b8',
    'midian-796': 'acc6d8e',
    negeb: 'a1cb244',
    'paddan-aram': 'a8ec7ba',
    paran: 'aa6b19b',
    philistia: 'ac71e65',
    phrygia: 'ab8ae56',
    sheba: 'a81ab85',
    shinar: 'af725b1',
    shur: 'acdbce0',
};

const path = (shape: string): string => `data/raw/openbible/${shape}.geojson`;

/** what to download, and where it goes */
export const regionFiles = Object.values(shapes).map(
    (s): [url: string, path: string] => [
        `https://raw.githubusercontent.com/openbibleinfo/Bible-Geocoding-Data/${commit}/geometry/${s}.geojson`,
        path(s),
    ],
);

type Ring = [lon: number, lat: number][];
type Shape = {
    features: {
        geometry:
            | { type: 'MultiPolygon'; coordinates: Ring[][] }
            | { type: 'Polygon'; coordinates: Ring[] }
            | { type: 'Point'; coordinates: number[] };
    }[];
};

/** a plain outline's shapes inside shapes: how large each is */
const sizes = [1.05, 1, 0.95, 0.9, 0.85, 0.8, 0.74, 0.68, 0.6];

const shrunk = (ring: Ring, by: number): Ring => {
    const lon = ring.reduce((n, p) => n + p[0], 0) / ring.length;
    const lat = ring.reduce((n, p) => n + p[1], 0) / ring.length;
    return ring.map(([x, y]) => [lon + (x - lon) * by, lat + (y - lat) * by]);
};

const draw = (ring: Ring): string =>
    ring
        .map(([lon, lat], i) => `${i ? 'L' : 'M'}${flat(lat, lon).join(' ')}`)
        .join('') + 'z';

export type Region = {
    /** its washes, widest first, as svg paths */
    washes: string[];
    /** the box round the middle one: left, top, right, bottom */
    box: [number, number, number, number];
};

export const regions = async (): Promise<Map<string, Region>> =>
    new Map(
        await Promise.all(
            Object.entries(shapes).map(
                async ([id, shape]): Promise<[string, Region]> => {
                    const { features } = JSON.parse(
                        await readFile(path(shape), 'utf8'),
                    ) as Shape;
                    const all = features.map((f) => f.geometry);
                    const bands = all.find((g) => g.type === 'MultiPolygon');
                    const plain = all.find((g) => g.type === 'Polygon');
                    const rings =
                        bands?.coordinates.map((p) => p[0]!) ??
                        sizes.map((by) => shrunk(plain!.coordinates[0]!, by));
                    const middle = rings[Math.floor(rings.length / 2)]!.map(
                        ([lon, lat]) => flat(lat, lon),
                    );
                    const xs = middle.map((p) => p[0]);
                    const ys = middle.map((p) => p[1]);
                    return [
                        id,
                        {
                            washes: rings.map(draw),
                            box: [
                                Math.min(...xs),
                                Math.min(...ys),
                                Math.max(...xs),
                                Math.max(...ys),
                            ],
                        },
                    ];
                },
            ),
        ),
    );
