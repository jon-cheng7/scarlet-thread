// Finding words in the text: where a search falls in a verse

/** lower case, with curly quotes straightened, letter for letter */
const plain = (s: string): string =>
    s
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[A-Z]/g, (c) => c.toLowerCase());

/** what's typed, as the words to look for */
export const wordsIn = (query: string): string[] =>
    plain(query).replace(/"/g, ' ').split(/\s+/).filter(Boolean);

/** where a run of text falls, only ever at the start of a word */
const starts = (text: string, run: string): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = text.indexOf(run); i >= 0; i = text.indexOf(run, i + 1))
        if (!i || !/[\p{L}\p{N}]/u.test(text[i - 1]!))
            out.push([i, i + run.length]);
    return out;
};

/** where a search falls in a verse: the words together, or else all of them anywhere in it */
export const found = (verse: string, words: string[]): [number, number][] => {
    if (!words.length) return [];
    const text = plain(verse);
    const together = starts(text, words.join(' '));
    if (together.length || words.length === 1) return together;
    const each = words.map((w) => starts(text, w));
    if (each.some((e) => !e.length)) return [];
    // one inside another, like 'love' in 'loved', counts once
    const out: [number, number][] = [];
    for (const [a, b] of each.flat().sort((x, y) => x[0] - y[0] || y[1] - x[1]))
        if (a >= (out.at(-1)?.[1] ?? 0)) out.push([a, b]);
    return out;
};
