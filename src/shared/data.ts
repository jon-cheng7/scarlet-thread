// The shapes of the built data in public/data/, and of the owner's own entries in data/mine/

/** a year, counted astronomically: 0 is 1 BC, -4003 is 4004 BC */
export type Year = number;

/** a verse as one number: book × 1,000,000 + chapter × 1,000 + verse */
export type Verse = number;

/** a run of verses, first to last */
export type Span = [first: Verse, last: Verse];

/** where an entry comes from: the dataset, the owner, or well-attested history outside the Bible */
export type Source = 'theographic' | 'mine' | 'history';

/** a date as best known: the chosen year, and how far it may be off */
export type When = {
    at: Year;
    until?: Year;
    earliest?: Year;
    latest?: Year;
    /** approximate, with no bounds given */
    rough?: boolean;
    /** month and day, 'MM-DD', where the text fixes one */
    day?: string;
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

/** what a dataset entry said before an override changed it */
type Was = { was?: Record<string, unknown> };

export type Event = Was & {
    id: string;
    source: Source;
    title: string;
    when: When;
    verses: Span[];
    people: string[];
    places: string[];
    /** the larger event this sits inside */
    partOf?: string;
    /** 1 shows zoomed out, 3 only up close */
    rank: number;
    note?: string;
    /** a page to check it against */
    cite?: string;
};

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
    over: 'time' | 'text';
    /** set by the build, from the folder the lens is in */
    source: Source;
    ranges: LensRange<At>[];
};

/** years for a time lens; verse refs when hand-written, verse numbers once built, for a text lens */
export type LensRange<At = Year | string> = {
    id: string;
    title: string;
    colour?: string;
    /** none for a section with no passages or years yet, like one still to come */
    from?: At;
    until?: At;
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

export type MineThread = Omit<Thread, 'source'>;
