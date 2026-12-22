// A person's or place's name in the text lights up under the pointer. Click it, or highlight it,
// and a button over it offers to open their card

import type { Card } from '../shared/data.ts';
import { button, el } from './dom.ts';
import { namer, type Name } from './names.ts';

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

/** the block a piece of text is read in, so a name is known by what's around it */
const blockOf = (within: Element): Element =>
    within.closest('p, li, h2, h3') ?? within;

/** how far into a block's text a spot is */
const into = (block: Element, node: Node, offset: number): number => {
    const before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(node, offset);
    return before.toString().length;
};

/** a stretch of a block's text, by how far in it starts and ends */
const stretch = (block: Element, from: number, to: number): Range => {
    const range = document.createRange();
    const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let past = 0;
    for (let t = texts.nextNode(); t; t = texts.nextNode()) {
        const end = past + (t.nodeValue?.length ?? 0);
        if (from >= past && from < end) range.setStart(t, from - past);
        if (to > past && to <= end) {
            range.setEnd(t, to - past);
            break;
        }
        past = end;
    }
    return range;
};

/** the spot in the text nearest a point */
const caretAt = (x: number, y: number): [Node, number] | undefined => {
    if ('caretPositionFromPoint' in document) {
        const at = document.caretPositionFromPoint(x, y);
        return at ? [at.offsetNode, at.offset] : undefined;
    }
    const r = (document as Document).caretRangeFromPoint(x, y);
    return r ? [r.startContainer, r.startOffset] : undefined;
};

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
        const whole = blockOf(within);
        const from = into(whole, range.startContainer, range.startOffset);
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

    /** the block last pointed at, and the names in it */
    let met: { block: Element; text: string; names: Name[] } | undefined;
    /** the name under the pointer, and the block it's in */
    let lit: { block: Element; range: Range } | undefined;
    const light = (to: typeof lit): void => {
        lit?.block.classList.remove('st-naming');
        lit = to;
        to?.block.classList.add('st-naming');
        if (!('highlights' in CSS)) return;
        if (to) CSS.highlights.set('st-named', new Highlight(to.range));
        else CSS.highlights.delete('st-named');
    };
    /** the name at a point, if there's one there with a card to open */
    const nameAt = (over: Element, x: number, y: number): typeof lit => {
        // what's already something to click stays that
        if (!over.closest(read) || over.closest('a, button')) return undefined;
        const caret = caretAt(x, y);
        const within = caret?.[0].parentElement;
        if (!caret || !within || !over.contains(caret[0])) return undefined;
        const block = blockOf(within);
        const text = block.textContent;
        if (met?.block !== block || met.text !== text)
            met = { block, text, names: namesIn(text, tags()) };
        const i = into(block, ...caret);
        const name = met.names.find(
            (n) =>
                n.from <= i && i <= n.to && n.cards.some((c) => c.id !== now()),
        );
        if (!name) return undefined;
        const range = stretch(block, name.from, name.to);
        // the nearest spot can be some way off, past a line's end
        return [...range.getClientRects()].some(
            (r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom,
        )
            ? { block, range }
            : undefined;
    };
    document.addEventListener('pointermove', (e) => {
        // a press keeps it lit, so a shaky click still lands
        if (e.pointerType !== 'mouse' || e.buttons) return;
        const to =
            e.target instanceof Element
                ? nameAt(e.target, e.clientX, e.clientY)
                : undefined;
        if (to || lit) light(to);
    });
    document.addEventListener('pointerleave', () => light(undefined));
    // a click highlights the whole name, which brings the offer
    document.addEventListener('click', () => {
        const sel = getSelection();
        if (!lit || !sel?.isCollapsed) return;
        sel.removeAllRanges();
        sel.addRange(lit.range);
    });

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
            if (lit) light(undefined);
            if (!node.hidden) offer();
        },
        { capture: true, passive: true },
    );
    window.addEventListener('resize', offer);

    return node;
};
