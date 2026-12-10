// The people and places named in a piece of prose that have a card to open

import type { Card } from '../shared/data.ts';

/** a name met in the text: where it sits, and whose it is */
export type Name = { from: number; to: number; card: Card };

/** finds each card's name the first time it comes up, given the ids the entry is tagged with. A
 * name more than one of them could mean is left alone */
export const namer = (
    cards: Card[],
): ((text: string, tags: Set<string>, met: Set<string>) => Name[]) => {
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
    return (text, tags, met) =>
        [...text.matchAll(pattern)].flatMap((m): Name[] => {
            const could = (owners.get(m[0]) ?? []).filter(
                (o) => !o.tagged || tags.has(o.card.id),
            );
            const card = could[0]?.card;
            if (!card || could.length > 1 || met.has(card.id)) return [];
            met.add(card.id);
            return [{ from: m.index, to: m.index + m[0].length, card }];
        });
};
