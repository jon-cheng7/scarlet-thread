// Prose made live: its verse references made links

import type { Book, Span } from '../shared/data.ts';
import { bookFinder, findRefs } from '../shared/refs.ts';
import { button, el } from './dom.ts';

/** makes plain text live */
export type Linker = (text: string) => (Node | string)[];

export const linker = (books: Book[], read: (span: Span) => void): Linker => {
    const find = bookFinder(books);
    return (text) => {
        const nodes: (Node | string)[] = [];
        const refs = [...findRefs(text, find)];
        let last = 0;
        refs.forEach((f, i) => {
            // a bracket just before or after a reference wraps with it, never alone
            const lead = text.slice(last, f.from).endsWith('(') ? 1 : 0;
            const next = refs[i + 1]?.from ?? text.length;
            const tail = /^\)[.,;:]?/.exec(text.slice(f.to, next))?.[0] ?? '';
            nodes.push(
                text.slice(last, f.from - lead),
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
        nodes.push(text.slice(last));
        return nodes;
    };
};
