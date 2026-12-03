// Downloads the sources into data/raw/: Theographic at a pinned commit, and the BSB text.
// Files already there are kept; pass --fresh to fetch them again

import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** the Theographic commit the build is checked against; moved on purpose, never left floating */
const commit = '4886c5adb73e2237463cc35d3e97cb4a8614fabd';
const theographic = `https://raw.githubusercontent.com/robertrouse/theographic-bible-metadata/${commit}/json`;

const files: [url: string, path: string][] = [
    ...['books', 'events', 'people', 'places', 'verses'].map(
        (name): [string, string] => [
            `${theographic}/${name}.json`,
            `data/raw/theographic/${name}.json`,
        ],
    ),
    ['https://bereanbible.com/bsb.txt', 'data/raw/bsb.txt'],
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
