// The pages of people nobody's written a card on, drawn from the text and the dataset

import type {
    Book,
    Card,
    Mentions,
    Person,
    Sketch,
    Span,
} from '../src/shared/data.ts';
import { spanLabel, verse } from '../src/shared/refs.ts';

/** the owner's word on someone, where the dataset's is wrong or spells them another way */
export type Mend = {
    id: string;
    /** what the text calls them, their own name first */
    names?: string[];
    title?: string;
    is?: string;
    /** what they are, if not a person */
    kind?: string;
    /** the passages to look for them in, in place of the dataset's */
    verses?: string[];
    /** a name that's a tribe's or a people's too, so only theirs where they're tagged */
    common?: boolean;
    /** null for one the text doesn't give */
    father?: string | null;
    mother?: string | null;
    partners?: string[];
    children?: string[];
    /** relatives to leave out */
    without?: string[];
    /** false to tell of no family */
    kin?: boolean;
};

type Parts = {
    /** who needs a page */
    ids: string[];
    mends: Mend[];
    people: Person[];
    mentions: Mentions;
    female: Set<string>;
    cards: Card[];
    /** the names of places */
    places: Set<string>;
    books: Book[];
    /** a book's verses, by chapter */
    versesOf: (b: Book) => string[][];
    /** a mend's passages, read */
    spansOf: (refs: string[], where: string) => Span[];
    fail: (msg: string) => void;
};

/** 'Lamech (father of Noah)' is Lamech */
const plain = (name: string): string => name.replace(/ \(.*\)$/, '');
/** someone the text never names, as 'Daughter of Lot' */
const nameless = /^(the|daughter|mother|concubine)\b/i;

const pattern = (names: string[]): RegExp =>
    new RegExp(
        String.raw`(?<![\p{L}\p{N}])(?:${names.join('|')})(?![\p{L}\p{N}])`,
        'u',
    );

/** verses that follow on, run together */
const joined = (verses: number[]): Span[] =>
    [...new Set(verses)]
        .sort((a, b) => a - b)
        .reduce<Span[]>((all, v) => {
            const last = all.at(-1);
            if (last?.[1] === v - 1) last[1] = v;
            else all.push([v, v]);
            return all;
        }, []);

/** a verse as it stands alone, trailing off where its sentence runs past it */
const alone = (text: string): string =>
    (/^\p{Ll}/u.test(text) ? '…' : '') + text.replace(/[,;:—–]$/, '…');

export const sketches = ({
    ids,
    mends,
    people,
    mentions,
    female,
    cards,
    places,
    books,
    versesOf,
    spansOf,
    fail,
}: Parts): Card[] => {
    const byId = new Map(people.map((p) => [p.id, p]));
    const mendOf = new Map(mends.map((m) => [m.id, m]));
    const cardOf = new Map(cards.map((c) => [c.id, c]));
    const byOrder = new Map(books.map((b) => [b.order, b]));
    const text = new Map<number, string>();
    for (const b of books)
        versesOf(b).forEach((c, i) =>
            c.forEach((t, k) => text.set(verse(b.order, i + 1, k + 1), t)),
        );
    const all = [...text.keys()].sort((a, b) => a - b);
    const chapters = new Map<number, number[]>();
    for (const v of all) {
        const c = Math.floor(v / 1000);
        chapters.set(c, [...(chapters.get(c) ?? []), v]);
    }
    const within = (spans: Span[]): number[] =>
        spans.length
            ? all.filter((v) => spans.some(([a, b]) => a <= v && v <= b))
            : [];

    for (const m of mends) {
        const where = `data/mine/sketches.json '${m.id}'`;
        for (const x of [
            m.id,
            m.father,
            m.mother,
            ...(m.partners ?? []),
            ...(m.children ?? []),
            ...(m.without ?? []),
        ])
            if (x && !byId.has(x)) fail(`${where}: no person '${x}'`);
    }

    const said = new Map<string, string | undefined>();
    /** what the text calls someone, if it names them */
    const nameOf = (id: string): string | undefined => {
        if (said.has(id)) return said.get(id);
        const p = byId.get(id)!;
        const own = mendOf.get(id)?.names?.[0];
        const name = plain(p.name);
        const found =
            own ??
            (cardOf.has(id) ? plain(cardOf.get(id)!.title) : undefined) ??
            (nameless.test(name) ? undefined : name);
        if (
            found &&
            !own &&
            !cardOf.has(id) &&
            !within(mentions[id] ?? []).some((v) =>
                pattern([name]).test(text.get(v)!),
            )
        )
            fail(
                `data/mine/sketches.json: '${id}' needs the name the text gives them, not '${name}'`,
            );
        said.set(id, found);
        return found;
    };

    /** how many people go by a name */
    const sharing = new Map<string, number>();
    for (const p of people)
        for (const n of new Set([
            plain(p.name),
            ...(mendOf.get(p.id)?.names ?? []),
        ]))
            sharing.set(n, (sharing.get(n) ?? 0) + 1);
    const taken = new Set(
        cards.flatMap((c) => [...c.names, ...(c.tagged ?? [])]),
    );
    /** whether a name is one person's, and no place's */
    const theirs = (n: string): boolean =>
        sharing.get(n) === 1 && !places.has(n) && !taken.has(n);

    return ids.flatMap((id): Card[] => {
        const p = byId.get(id);
        if (!p) return [];
        const m: Partial<Mend> = mendOf.get(id) ?? {};
        const names = m.names ?? [plain(p.name)];
        const called = pattern(names);
        const naming = (vs: number[]): number[] =>
            vs.filter((v) => called.test(text.get(v)!));
        const known = naming(
            within(
                m.verses
                    ? spansOf(m.verses, `data/mine/sketches.json '${id}'`)
                    : (mentions[id] ?? []),
            ),
        );
        // the dataset misses some: a name that's one person's is looked for through each
        // chapter they're in
        const more =
            !m.verses && names.every(theirs)
                ? naming(
                      [
                          ...new Set(known.map((v) => Math.floor(v / 1000))),
                      ].flatMap((c) => chapters.get(c) ?? []),
                  )
                : [];
        const named = joined([...known, ...more]);
        const first = named[0]?.[0];
        if (first === undefined) {
            fail(
                `data/mine/sketches.json: '${id}' is never called ${names.join(' or ')} in their verses`,
            );
            return [];
        }

        const who = (
            how: string,
            of: (string | null | undefined)[],
        ): Sketch['kin'] => {
            const found = [...new Set(of)].flatMap((x) => {
                const name =
                    x && !m.without?.includes(x) ? nameOf(x) : undefined;
                return x && name ? [{ id: x, name }] : [];
            });
            return found.length ? [{ how, who: found }] : [];
        };
        const her = female.has(id);
        const kin =
            m.kin === false
                ? []
                : [
                      ...who('Father', [
                          m.father === undefined ? p.father : m.father,
                      ]),
                      ...who('Mother', [
                          m.mother === undefined ? p.mother : m.mother,
                      ]),
                      ...who(
                          her ? 'Husband' : 'Wife',
                          m.partners ?? p.partners,
                      ),
                      ...who(
                          'Children',
                          m.children ??
                              people
                                  .filter(
                                      (x) => x.father === id || x.mother === id,
                                  )
                                  .map((x) => x.id),
                      ),
                  ];
        const nearest = kin[0];
        const role = {
            Father: her ? 'Daughter' : 'Son',
            Mother: her ? 'Daughter' : 'Son',
            Wife: 'Husband',
            Husband: 'Wife',
            Children: her ? 'Mother' : 'Father',
        }[nearest?.how ?? ''];
        const title = m.title ?? names[0]!;
        const own = m.common ? [] : names.filter(theirs);
        const spoken = joined([...known, ...more])
            .flatMap(([a, b]) => all.filter((v) => a <= v && v <= b))
            .map((v) => text.get(v)!);
        return [
            {
                id,
                title,
                is:
                    m.is ??
                    (nearest && role
                        ? `${role} of ${nearest.who[0]!.name}`
                        : ''),
                about: '',
                names: own,
                tagged: names.filter((n) => !own.includes(n)),
                sketch: {
                    kind: m.kind,
                    also: names.filter(
                        (n) =>
                            /^\p{Lu}/u.test(n) &&
                            !title.includes(n) &&
                            spoken.some((t) => pattern([n]).test(t)),
                    ),
                    first: {
                        says: alone(text.get(first)!),
                        at: spanLabel([first, first], byOrder),
                    },
                    kin,
                    named: named.map((s) => spanLabel(s, byOrder)),
                },
            },
        ];
    });
};
