// The switch on the books page between the 66 books and the 73 of a Catholic Bible, on the
// background at its corner

import { button, drawing, el, shape } from './dom.ts';

/** spines on a shelf, the last two the ones that come and go */
const spines = [
    'M4 23V7',
    'M10 23V4',
    'M16 23V9',
    'M22 23V5',
    'M28 23V8',
    'M36 23V4',
    'M42 23V8',
];

export const shelving = (
    on: boolean,
    pick: (on: boolean) => void,
): HTMLElement => {
    const count = el('span', 'st-shelving-count');
    const whose = el('span', 'st-shelving-whose');
    const svg = drawing(46, 28);
    svg.append(
        ...spines.map((d, i) =>
            shape('path', { d, class: i > 4 ? 'st-spine-more' : '' }),
        ),
    );
    const word = el('span', 'st-strand-name');
    const node = button(
        '',
        () => {
            on = !on;
            tell();
            pick(on);
        },
        'st-shelving',
    );
    node.append(
        el('span', 'st-pairing-names', count, whose),
        el('span', 'st-shelving-flip', svg, word),
    );
    const tell = (): void => {
        node.classList.toggle('st-on', on);
        count.textContent = on ? '73 books' : '66 books';
        whose.textContent = on ? 'Catholic Bible' : 'Protestant Bible';
        word.textContent = on ? 'Hide 7' : 'Add 7';
        node.title = on
            ? 'Hide the books only Catholic and Orthodox Bibles have'
            : 'Show the seven more books of a Catholic Bible';
        node.setAttribute('aria-pressed', String(on));
    };
    tell();
    return node;
};
