// The people and places named in a piece of prose that have a card to open

import type { Card, Event } from '../shared/data.ts';

/** whether an entry has someone or somewhere in it */
export const isIn = (c: Card, e: Event): boolean =>
    e.people.includes(c.id) ||
    e.places.includes(c.id) ||
    !!c.events?.includes(e.id);

/** a name met in the text: where it sits, and whose it is or could be */
export type Name = { from: number; to: number; cards: Card[] };

/** finds each card's names, given the ids the entry is tagged with to tell who's meant by a
 * shared one */
export const namer = (
    cards: Card[],
): ((text: string, tags: Set<string>) => Name[]) => {
    /** whose each name could be, and whether only where they're tagged */
    const owners = new Map<string, { card: Card; tagged: boolean }[]>();
    const add = (names: string[], card?: Card, tagged = false): void => {
        for (const n of names)
            owners.set(n, [
                ...(owners.get(n) ?? []),
                ...(card ? [{ card, tagged }] : []),
            ]);
    };
    for (const c of cards) {
        add(c.names, c);
        add(c.tagged ?? [], c, true);
        // other people's names, met first so they're never taken for this one's
        add(c.not ?? []);
    }
    const any = [...owners.keys()]
        .sort((a, b) => b.length - a.length)
        .join('|');
    // not the name of a book, as in '1 Samuel' and 'Daniel 3'
    const pattern = new RegExp(
        String.raw`(?<![\p{L}\p{N}]|\d )(?:${any})(?![\p{L}\p{N}]| \d)`,
        'gu',
    );
    return (text, tags) =>
        [...text.matchAll(pattern)].flatMap((m): Name[] => {
            const all = owners.get(m[0]) ?? [];
            const sure = all.filter((o) => !o.tagged || tags.has(o.card.id));
            // somewhere with no more than a map isn't guessed at, nor someone only sketched
            const could = (
                sure.length
                    ? sure
                    : all.filter((o) => !o.card.bare && !o.card.sketch)
            ).map((o) => o.card);
            return could.length
                ? [{ from: m.index, to: m.index + m[0].length, cards: could }]
                : [];
        });
};
