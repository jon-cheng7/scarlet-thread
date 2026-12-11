// Highlight a person's or place's name in the text, and a button over it offers to open their card

import type { Card } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { namer } from './names.ts';

type Parts = {
    cards: Card[];
    /** the ids the text's entry is tagged with, to tell who's meant by a shared name */
    tags: () => Set<string>;
    /** the card open already, which needn't be offered */
    now: () => string | undefined;
    open: (card: Card) => void;
};

/** where there's text to highlight */
const read = '.st-panel-body, .st-thread-body, .st-lore-page, .st-reader';
/** the most offered at once */
const most = 3;
/** how far it keeps from the text and the window's edges, and from a phone's own handles */
const gap = 8;
const handles = 56;

/** has a finger to point with, so the phone's own menu sits over the text */
const finger = matchMedia('(pointer: coarse)');

export const inspector = ({ cards, tags, now, open }: Parts): HTMLElement => {
    const namesIn = namer(cards);
    const node = el('div', 'st-inspect');
    node.hidden = true;
    // a press keeps the text highlighted
    node.addEventListener('pointerdown', (e) => e.preventDefault());

    /** who and where the highlighted text names, even in part */
    const named = (range: Range): Card[] => {
        const at = range.commonAncestorContainer;
        const within = at instanceof Element ? at : at.parentElement;
        if (!within?.closest(read)) return [];
        // read in its sentence, so a name is known by what's around it
        const whole = within.closest('p, li, h2, h3') ?? within;
        const before = document.createRange();
        before.setStart(whole, 0);
        before.setEnd(range.startContainer, range.startOffset);
        const from = before.toString().length;
        const until = from + range.toString().length;
        const met = namesIn(whole.textContent, tags())
            .filter((n) => n.from < until && n.to > from)
            .flatMap((n) => n.cards);
        return [...new Set(met)].filter((c) => c.id !== now());
    };

    let offered: Card[] = [];
    let down = false;
    const offer = (): void => {
        const sel = getSelection();
        const range =
            !down && sel && !sel.isCollapsed && sel.rangeCount
                ? sel.getRangeAt(0)
                : undefined;
        const found = range ? named(range).slice(0, most) : [];
        node.hidden = !found.length;
        if (!range || !found.length) return;
        if (
            found.length !== offered.length ||
            found.some((c, i) => c !== offered[i])
        ) {
            offered = found;
            node.replaceChildren(
                ...found.map((c) => {
                    const b = button(
                        `Inspect ${c.title}`,
                        () => {
                            getSelection()?.removeAllRanges();
                            node.hidden = true;
                            open(c);
                        },
                        'st-inspect-name',
                    );
                    b.title = c.is;
                    return b;
                }),
            );
        }
        const r = range.getBoundingClientRect();
        const w = node.offsetWidth;
        const h = node.offsetHeight;
        const left = Math.max(
            gap,
            Math.min(innerWidth - w - gap, r.left + r.width / 2 - w / 2),
        );
        // over the text, as the reader's own button goes under it
        const over = r.top - h - gap;
        const under = finger.matches || over < gap;
        const top = under ? r.bottom + (finger.matches ? handles : gap) : over;
        node.style.left = `${left}px`;
        node.style.top = `${Math.max(gap, Math.min(innerHeight - h - gap, top))}px`;
    };

    document.addEventListener('selectionchange', offer);
    // it waits for the mouse to let go
    window.addEventListener(
        'pointerdown',
        (e) => {
            if (e.pointerType !== 'mouse' || e.button) return;
            if (e.target instanceof Node && node.contains(e.target)) return;
            down = true;
            node.hidden = true;
        },
        true,
    );
    const done = (): void => {
        if (!down) return;
        down = false;
        offer();
    };
    window.addEventListener('pointerup', done, true);
    window.addEventListener('pointercancel', done, true);
    // what scrolls takes its text along
    window.addEventListener(
        'scroll',
        () => {
            if (!node.hidden) offer();
        },
        { capture: true, passive: true },
    );
    window.addEventListener('resize', offer);

    return node;
};
