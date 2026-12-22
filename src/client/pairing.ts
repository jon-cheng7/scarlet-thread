// How two timelines share the line, set from the background at the timeline's corner: which is
// above and which below, or both merged on it, each in its own colour

import { button, drawing, el, shape, still, time, token } from './dom.ts';
import type { Pair, Way } from './bar.ts';

/** the two strands, upper and lower, apart and braided: the same curves, so one eases into the
 * other */
const strands: Record<Way, [string, string]> = {
    split: [
        'M2 6C12 6 18 6 28 6C38 6 44 6 54 6',
        'M2 22C12 22 18 22 28 22C38 22 44 22 54 22',
    ],
    together: [
        'M2 8C12 8 18 20 28 20C38 20 44 8 54 8',
        'M2 20C12 20 18 8 28 8C38 8 44 20 54 20',
    ],
};

export type Pairing = {
    node: HTMLElement;
    /** show this pair; gone while there's only one */
    tell: (pair: Pair) => void;
};

export const pairing = (
    titleOf: (id: string) => string,
    /** whether the upper one takes the second colour */
    turned: (pair: Pair) => boolean,
    pick: (pair: Pair) => void,
): Pairing => {
    let pair: Pair = { first: '', second: '', way: 'split' };

    const names = [
        el('span', 'st-pairing-name st-pairing-first'),
        el('span', 'st-pairing-name st-pairing-second'),
    ];

    const arrows = drawing(20, 20);
    arrows.append(
        shape('path', { d: 'M6 16V4M3 7l3-3 3 3M14 4v12M11 13l3 3 3-3' }),
    );
    const swap = button(
        '',
        () => {
            pick({ ...pair, first: pair.second, second: pair.first });
            // each slides in from the other's place
            const [a, b] = names.map((n) => n.offsetTop);
            if (still.matches) return;
            names.forEach((n, i) => {
                const from = i ? a! - b! : b! - a!;
                n.animate(
                    [
                        { transform: `translateY(${from}px)` },
                        { transform: 'none' },
                    ],
                    {
                        duration: time(token('--st-calm')),
                        easing: token('--st-ease-out'),
                    },
                );
            });
        },
        'st-pairing-swap',
    );
    swap.append(arrows);

    const braid = drawing(56, 28);
    const paths = [
        shape('path', { class: 'st-strand-first' }),
        shape('path', { class: 'st-strand-second' }),
    ];
    braid.append(...paths);
    const word = el('span', 'st-strand-name');
    const merge = button(
        '',
        () =>
            pick({ ...pair, way: pair.way === 'split' ? 'together' : 'split' }),
        'st-strand',
    );
    merge.append(braid, word);

    const node = el(
        'div',
        'st-pairing',
        el('div', 'st-pairing-names', ...names),
        swap,
        merge,
    );
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', 'How the two timelines share the line');

    const tell = (to: Pair): void => {
        pair = { ...to };
        const merged = pair.way === 'together';
        node.hidden = !pair.second;
        node.classList.toggle('st-merged', merged);
        names[0]!.textContent = titleOf(pair.first);
        names[1]!.textContent = titleOf(pair.second);
        node.classList.toggle('st-turned', turned(pair));
        // merged, only their periods are above and below
        swap.title = merged
            ? 'Swap whose periods are above'
            : 'Swap which is above';
        swap.setAttribute('aria-label', swap.title);
        paths.forEach((p, i) => {
            const d = strands[pair.way][i]!;
            p.setAttribute('d', d);
            // the one that eases
            p.style.setProperty('d', `path("${d}")`);
        });
        word.textContent = merged ? 'Split' : 'Merge';
        merge.title = merged
            ? 'One above the line, one below'
            : 'Both on the line, each in its colour';
    };
    tell(pair);
    return { node, tell };
};
