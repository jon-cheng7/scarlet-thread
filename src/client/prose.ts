// Prose made live: its verse references, and the people and places with a card, made links

import type { Book, Card, Span } from '../shared/data.ts';
import { bookFinder, findRefs } from '../shared/refs.ts';
import { button, el } from './dom.ts';
import { namer } from './names.ts';

/** makes plain text live, given the ids its entry is tagged with, and the cards already met, which
 * aren't linked again */
export type Linker = (
    text: string,
    tags: Set<string>,
    met: Set<string>,
) => (Node | string)[];

export const linker = (
    books: Book[],
    cards: Card[],
    read: (span: Span) => void,
    open: (card: Card) => void,
): Linker => {
    const find = bookFinder(books);
    const namesIn = namer(cards);
    const named: Linker = (text, tags, met) => {
        const nodes: (Node | string)[] = [];
        let last = 0;
        for (const { from, to, card } of namesIn(text, tags, met)) {
            const b = button(
                text.slice(from, to),
                () => open(card),
                'st-panel-name',
            );
            b.title = card.is;
            nodes.push(text.slice(last, from), b);
            last = to;
        }
        return [...nodes, text.slice(last)];
    };
    return (text, tags, met) => {
        const nodes: (Node | string)[] = [];
        const refs = [...findRefs(text, find)];
        let last = 0;
        refs.forEach((f, i) => {
            // a bracket just before or after a reference wraps with it, never alone
            const lead = text.slice(last, f.from).endsWith('(') ? 1 : 0;
            const next = refs[i + 1]?.from ?? text.length;
            const tail = /^\)[.,;:]?/.exec(text.slice(f.to, next))?.[0] ?? '';
            nodes.push(
                ...named(text.slice(last, f.from - lead), tags, met),
                el(
                    'span',
                    'st-panel-held',
                    text.slice(f.from - lead, f.from),
                    button(
                        text.slice(f.from, f.to),
                        () => read(f.span),
                        'st-panel-verse',
                    ),
                    tail,
                ),
            );
            last = f.to + tail.length;
        });
        nodes.push(...named(text.slice(last), tags, met));
        return nodes;
    };
};
