// The shapes of the built data in public/data/, and of the owner's own entries in data/mine/

/** a year, counted astronomically: 0 is 1 BC, -4003 is 4004 BC */
export type Year = number;

/** a verse as one number: book × 1,000,000 + chapter × 1,000 + verse */
export type Verse = number;

/** a run of verses, first to last */
export type Span = [first: Verse, last: Verse];

/** a heading set in the text above the verse it starts at: a part like Book I (0), a section (1),
    or a section within one (2) */
export type Heading = {
    chapter: number;
    verse: number;
    level: 0 | 1 | 2;
    text: string;
};

/** a Hebrew, Aramaic or Greek word under a verse, with the stretch of its English it becomes
    (from and to, the same where it has none, or -1 where it couldn't be found); a chapter's words
    are kept by verse number in public/words/ */
export type Word = [
    from: number,
    to: number,
    original: string,
    sound: string,
    grammar: string,
    language: 'H' | 'A' | 'G',
    strong: string,
];

/** what a Strong's number means: a short meaning, and for Greek a fuller definition; kept a
    hundred numbers to a file in public/words/meanings/, like H4.json for H400 to H499 */
export type Meaning = [gloss: string, definition?: string];

/** a book's text: its verses by chapter, and its headings in order */
export type BookText = { verses: string[][]; heads: Heading[] };

/** where an entry comes from: the dataset, the owner, well-attested history outside the Bible,
 * or the church's story after it */
export type Source = 'theographic' | 'mine' | 'history' | 'church';

/** a date as best known: the chosen year, and how far it may be off */
export type When = {
    at: Year;
    until?: Year;
    earliest?: Year;
    latest?: Year;
    /** approximate, with no bounds given */
    rough?: boolean;
    /** scholars disagree on it: shown as disputed, never as known */
    disputed?: boolean;
    /** month and day, 'MM-DD', where the text fixes one */
    day?: string;
    /** the month of its year, counted the Bible's way from the Passover month: 1 to 12 */
    month?: number;
    /** the earliest and latest come along with what it's counted from, rather than being its own */
    carried?: boolean;
    /** the answers it hangs on, as a date names them: 'late Exodus' */
    by?: string[];
};

export type Book = {
    osis: string;
    name: string;
    short: string;
    order: number;
    testament: 'old' | 'new';
    division: string;
    /** verse counts, one per chapter */
    chapters: number[];
    /** other names the text goes by, like 'Psalm' */
    aliases: string[];
};

/** a book, or more of one, that Catholic Bibles have and Protestant ones don't; there's no text
 * of it here to read */
export type ExtraBook = {
    id: string;
    name: string;
    /** the book it comes after */
    after: string;
    /** the book whose kind it is, when that isn't the one it comes after */
    with?: string;
    /** more chapters of the book it comes after, not a book of its own */
    adds?: boolean;
    first: number;
    last: number;
    /** what's in it, in a line */
    about: string;
};

/** what a dataset entry said before an override changed it */
type Was = { was?: Record<string, unknown> };

/** one answer to a dating question: an early Exodus, a short sojourn */
export type Answer = {
    id: string;
    title: string;
    /** how a date names it: 'late Exodus' */
    short?: string;
    note?: string;
    /** the year it puts the question at, for dates counted from it */
    year?: When;
    /** the entry time begins with under this answer; nothing is drawn before it */
    start?: string;
};

/** a question dates hang on, toggled on its own; the first answer is the Historical-Critical one */
export type Question = {
    id: string;
    title: string;
    note?: string;
    answers: Answer[];
};

/** the answer picked for each question, by question id */
export type Choice = Record<string, string>;

/** a date as written: a year, or counted from a question's year or another entry */
export type DateSpec = Omit<When, 'at'> & {
    at?: Year;
    /** a question id, or an entry id */
    from?: string;
    before?: number;
    after?: number;
    /** how many years it runs, so a counted span's end moves with its start */
    lasting?: number;
};

/** how far scholars agree on when it was: see TAGGING.md */
export type Agreement = 'accepted' | 'conventional' | 'disputed';

export const agreements: Record<Agreement, string> = {
    accepted: 'Broadly accepted',
    conventional: 'Conventional',
    disputed: 'Disputed',
};

/** whether it happened, apart from when: see TAGGING.md */
export type Historicity =
    | 'established'
    | 'probable'
    | 'plausible'
    | 'disputed'
    | 'undetermined'
    | 'na';

export const historicities: Record<Historicity, string> = {
    established: 'Established',
    probable: 'Probable',
    plausible: 'Plausible',
    disputed: 'Disputed',
    undetermined: 'Undetermined',
    na: 'N/A',
};

/** a view whose places are typed on entries as tags: 'covenantal/abrahamic' */
export type TagView = {
    id: string;
    title: string;
    note?: string;
    tags: {
        id: string;
        title: string;
        note?: string;
        /** the entry an era starts at: a view whose tags have these is a run of eras along the
         * timeline, each to the next one's start, and entries take theirs from where they fall */
        from?: string;
        /** or the year it starts, where no entry marks it */
        at?: Year;
    }[];
};

export type Event = Was & {
    id: string;
    source: Source;
    title: string;
    /** tags as view and place: 'covenantal/abrahamic' */
    tags?: string[];
    historicity?: Historicity;
    /** how far its date is agreed; worked out when not given */
    agreement?: Agreement;
    /** why its historicity is what it is; [text](url) links inline */
    evidence?: string;
    /** what it is, in plain words */
    description?: string;
    /** why the date is what it is; [text](url) links inline */
    basis?: string;
    /** what it means in the story of redemption */
    significance?: string;
    /** where it sits in the whole story, the Scarlet Thread; [text](url) links inline */
    thread?: string;
    /** the promise of the Messiah it holds, called out in its Scarlet Thread */
    messianic?: string;
    /** the date under the default answers, and under any that give none */
    when?: DateSpec;
    /** dates under other answers, by question and answer: 'sojourn/short' */
    dates?: Record<string, DateSpec>;
    /** where it sits when the chosen answers give it no date: its stretch of undated story comes
     * just before this year, rather than before the next dated entry in the text */
    near?: Year;
    verses: Span[];
    people: string[];
    places: string[];
    /** the larger event this sits inside */
    partOf?: string;
    /** a collection: written by hand before any parts name it, and set by the build once they do */
    collection?: boolean;
    /** a collection that leaves only its parts once open: no rail, title or span of its own */
    hides?: boolean;
    /** a stretch of time that holds nothing, like the Bondage in Egypt: tinted along the line, its
     * stem at its middle, opening into a band and a title once its title fits */
    period?: boolean;
    /** the branch it's on: none for the main line */
    branch?: string;
    /** 0 always shows, 1 zoomed out, 3 only up close */
    rank: number;
    note?: string;
    /** pages to check it against, or one */
    cite?: string | string[];
};

/** an event with its date settled for one choice of answers, ready to draw. One with no date
 * under them hovers at a rough year: `when.at` is that year, and `back` nudges it earlier, in
 * places on the axis, to keep the text's order among others at the same year */
export type Dated = Event & { when: When; back?: number };

/** how far a date is agreed: as rated, or else disputed when it's disputed or hangs on a
 * question, conventional when rough, and broadly accepted otherwise */
export const agreementOf = (e: Dated): Agreement =>
    e.agreement ??
    (e.when.disputed ? 'disputed' : e.when.rough ? 'conventional' : 'accepted');

export type Person = Was & {
    id: string;
    source: Source;
    name: string;
    born?: When;
    died?: When;
    /** the years of the verses that mention them, where birth and death aren't known */
    seen?: [from: Year, until: Year];
    father?: string;
    mother?: string;
    partners: string[];
    rank: number;
    note?: string;
};

/** the verses that name each person, by id: mentions.json, loaded when a card needs it */
export type Mentions = Record<string, Span[]>;

export type Place = {
    id: string;
    source: Source;
    name: string;
    lat?: number;
    lon?: number;
    kind?: string;
    /** the main record when this is another name for it */
    canonical?: string;
};

/** a place put on a map */
export type Spot = {
    id: string;
    name: string;
    lat: number;
    lon: number;
    kind?: string;
    /** what the text calls it, where that's not its name */
    names?: string[];
    /** nobody's certain where it was */
    unsure?: boolean;
    /** a region's rough extent as it lies flat: left, top, right, bottom */
    box?: [number, number, number, number];
};

/** the maps' coasts, lakes and rivers, as svg paths */
export type Land = {
    land: string;
    lakes: string;
    rivers: string;
    /** regions by id: each a few shapes, widest first, to lay over each other */
    areas: Record<string, string[]>;
};

/** what a person or place is, opened from their name in the text; its id is theirs */
/** what the text and the dataset know of someone nobody's written a card on */
export type Sketch = {
    /** what they are, if not a person */
    kind?: string;
    /** their other names */
    also: string[];
    /** the verse that first names them */
    first: { says: string; at: string };
    kin: { how: string; who: { id: string; name: string }[] }[];
    /** the passages that name them, in order */
    named: string[];
};

export type Card = {
    id: string;
    title: string;
    /** who or what they are, in a few words */
    is: string;
    about: string;
    /** what the text calls them */
    names: string[];
    /** names others share, theirs only in an entry tagged with them */
    tagged?: string[];
    /** names that hold theirs but are someone else's */
    not?: string[];
    /** entries it's in without being tagged there */
    events?: string[];
    /** a place, not a person: worked out by the build */
    place?: boolean;
    /** nothing's written on it yet, so it's only a place to see on the map: worked out by the
     * build */
    bare?: boolean;
    /** in place of an 'about': worked out by the build */
    sketch?: Sketch;
};

export type ThreadKind =
    'type' | 'fulfilment' | 'quotation' | 'echo' | 'contrast' | 'other';

/** a connection; each end is an id, or a verse ref like 'Gen.22.1-19' */
export type Thread = {
    id: string;
    source: Source;
    from: string;
    to: string;
    kind: ThreadKind;
    label?: string;
    note?: string;
    /** the covenant whose promise it keeps, by its milestone's id in the Covenantal lens */
    covenant?: string;
    /** still to be kept: it runs on past today, its end a verse ref */
    yet?: boolean;
    /** the one reading of its lens it's shown under; none for all of them */
    reading?: string;
    verses?: Span[];
    cite?: string[];
};

/** a story thread to follow: entries that belong together, in order, each with what it adds */
export type Path = {
    id: string;
    title: string;
    /** what it's about, in a line */
    about: string;
    stops: { at: string; says: string }[];
};

/** a change to a dataset entry, in a named set; one set ('mine') for now, room for alternate chronologies */
export type Override = {
    set: string;
    target: string;
    changes: Record<string, unknown>;
    note?: string;
};

/** a way of grouping: ranges over time or over the text, which may nest */
export type Lens<At = Year | string> = {
    id: string;
    title: string;
    /** how the toolbar says it over the books: 'by genre', not 'through the Genre lens' */
    by?: string;
    over: 'time' | 'text';
    /** set by the build, from the folder the lens is in */
    source: Source;
    ranges: LensRange<At>[];
    /** the lens's milestones on the timeline: the very biggest turns, each flying from an entry */
    flags?: Flag[];
    /** the ways its promises are read, the first the one shown unless another is chosen */
    readings?: { id: string; title: string }[];
    /** the entries that stay at full strength while the rest of the timeline fades under it */
    unfaded?: string[];
};

/** a second line beside the main one, on the same years: see BRANCHES.md. Its ends are years,
 * or entries, whose start or end it takes; without them it runs from its first entry to its last */
export type Branch = {
    id: string;
    title: string;
    source: Source;
    from?: Year | string;
    until?: Year | string;
    /** curves out of the main line, rather than starting on its own */
    splits?: boolean;
    /** curves back into the main line, rather than ending */
    remerges?: boolean;
    /** what the main line is called while this runs beside it: 'Judah' */
    main?: string;
};

/** a milestone flown on the timeline, at an entry's place, so it moves with its date */
export type Flag = {
    id: string;
    title: string;
    /** the entry it flies from */
    at?: string;
    /** flies from the dotted stretch past today, still to come, instead of from an entry */
    yet?: boolean;
    /** its story, in plain words */
    description?: string;
    /** its part in the whole story, with the works that argue it linked as [text](url) */
    significance?: string;
    cite?: string[];
};

/** years for a time lens; verse refs when hand-written, verse numbers once built, for a text lens */
export type LensRange<At = Year | string> = {
    id: string;
    title: string;
    colour?: string;
    /** none for a section with no passages or years yet, like one still to come */
    from?: At;
    until?: At;
    /** more of the text it takes in, away from the rest: Acts, under History */
    also?: { from: At; until: At }[];
    parts?: LensRange<At>[];
    note?: string;
    /** a page to check it against */
    cite?: string;
};

/** an own event as written by hand: verses as refs, rank optional */
export type MineEvent = Omit<
    Event,
    'source' | 'verses' | 'rank' | 'was' | 'people' | 'places'
> & {
    verses?: string[];
    rank?: number;
    people?: string[];
    places?: string[];
};

export type MinePerson = Omit<
    Person,
    'source' | 'rank' | 'partners' | 'was'
> & {
    verses?: string[];
    partners?: string[];
    rank?: number;
};

export type MineThread = Omit<Thread, 'source' | 'verses'> & {
    verses?: string[];
};
