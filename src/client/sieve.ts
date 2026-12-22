// Which entries the timeline shows, by importance, set from the toolbar: one button, stepping
// from all of them to the main ones to only the key ones

import { button, drawing, el, shape } from './dom.ts';

/** how far down in importance the timeline goes: '' for all the way */
export type Depth = 'key' | 'main' | '';

/** the least important rank each lets through */
export const leastOf: Record<Depth, number> = {
    key: 0,
    main: 1,
    '': Infinity,
};

/** each step in the order a press takes them, and how many of the dots it keeps */
export const steps: {
    depth: Depth;
    word: string;
    says: string;
    dots: number;
}[] = [
    { depth: '', word: 'All', says: 'all events', dots: 3 },
    { depth: 'main', word: 'Main', says: 'the main events', dots: 2 },
    { depth: 'key', word: 'Key', says: 'only the key events', dots: 1 },
];

/** the dots' sizes, the most important first */
const sizes = [5, 3.5, 2];
const gap = 4;
const width = 32;

/** where each dot sits with only the first so many kept, those in the middle of the drawing and
 * the rest shrunk to nothing just past them */
const placed = (count: number): { x: number; r: number }[] => {
    const kept = sizes.slice(0, count);
    const across = kept.reduce((sum, r) => sum + 2 * r, gap * (count - 1));
    let x = (width - across) / 2;
    return sizes.map((r, i) => {
        if (i >= count) return { x, r: 0 };
        const at = x + r;
        x += 2 * r + gap;
        return { x: at, r };
    });
};

/** how far down the timeline goes now, and how to change it */
export type Sifting = { value: () => Depth; pick: (d: Depth) => void };

export const sieve = ({
    value,
    pick,
}: Sifting): {
    node: HTMLButtonElement;
    /** say again what's chosen, after it's changed from elsewhere */
    tell: () => void;
} => {
    const at = (): number => steps.findIndex((s) => s.depth === value());
    const next = (): (typeof steps)[number] =>
        steps[(at() + 1) % steps.length]!;

    const svg = drawing(width, 28);
    const dots = sizes.map(() => shape('circle', { r: 1 }));
    svg.append(...dots);
    const word = el('span', 'st-sieve-word');
    const node = button(
        '',
        () => {
            pick(next().depth);
            tell();
        },
        'st-dial st-sieve',
    );
    node.append(svg, word);

    const tell = (): void => {
        const s = steps[at()]!;
        placed(s.dots).forEach(({ x, r }, n) => {
            dots[n]!.style.transform = `translate(${x}px, 14px) scale(${r})`;
        });
        word.textContent = s.word;
        node.title = `Showing ${s.says}. Press for ${next().says}`;
        node.setAttribute('aria-label', node.title);
    };
    tell();
    return { node, tell };
};
