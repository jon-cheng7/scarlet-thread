// How the timeline's lens reads its promises, on the background at the timeline's corner: the
// ways by name and a knob beside the one chosen, the whole of it a button to the next

import { button, el } from './dom.ts';

type Way = { id: string; title: string };

export const ways = (
    pick: (id: string) => void,
): {
    node: HTMLElement;
    /** the ways there are and the one chosen; gone with fewer than two */
    tell: (all: Way[], on: string) => void;
} => {
    let next = '';
    const names = el('span', 'st-ways-names');
    const knob = el('span', 'st-ways-knob');
    const node = button('', () => pick(next), 'st-ways');
    node.append(names, el('span', 'st-ways-track', knob));

    let laid = '';
    const tell = (all: Way[], on: string): void => {
        node.hidden = all.length < 2;
        if (node.hidden) return;
        const key = all.map((w) => w.id).join(' ');
        if (key !== laid) {
            laid = key;
            names.replaceChildren(
                ...all.map((w) => el('span', 'st-ways-name', w.title)),
            );
            node.style.setProperty('--st-ways', String(all.length));
        }
        const i = Math.max(
            all.findIndex((w) => w.id === on),
            0,
        );
        [...names.children].forEach((n, k) =>
            n.classList.toggle('st-on', k === i),
        );
        knob.style.transform = `translateY(${i * 100}%)`;
        const then = all[(i + 1) % all.length]!;
        next = then.id;
        node.title = `Promises read as ${all[i]!.title}. Press for ${then.title}`;
        node.setAttribute('aria-label', node.title);
    };
    tell([], '');
    return { node, tell };
};
