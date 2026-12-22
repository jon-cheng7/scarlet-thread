// The panel for a picked event: when it was under the chosen answers, what it is, how sure we can be
// that it happened, where it sits in the big picture, why it's dated as it is, and where to check it

import {
    agreementOf,
    agreements,
    historicities,
    type Agreement,
    type Book,
    type Card,
    type Dated,
    type Historicity,
    type Lens,
    type Span,
    type Spot,
    type TagView,
} from '../shared/data.ts';
import { spanLabel } from '../shared/refs.ts';
import { button, el, time } from './dom.ts';
import { chart, whereabouts } from './map.ts';
import { linker } from './prose.ts';
import { sketched } from './sketch.ts';
import { reader, type Motion } from './reader.ts';
import { dateText, type Milestone } from './timeline.ts';

/** what each date rating means, as TAGGING.md puts it */
const agreed: Record<Agreement, string> = {
    accepted: 'Scholars broadly agree on this date, give or take a little.',
    conventional: 'The standard working date: widely used, but approximate.',
    disputed: 'Scholars seriously disagree over when this was.',
};

/** a section whose rating sits beside its label, its meaning below */
const rated = (
    label: string,
    chip: string,
    word: string,
    meaning: string,
    ...body: (Node | string)[]
): HTMLElement =>
    el(
        'section',
        'st-panel-part',
        el(
            'div',
            'st-panel-rated',
            el('h3', 'st-panel-label', label),
            el('span', `st-panel-rating ${chip}`, word),
        ),
        el('p', 'st-panel-text', meaning),
        ...body,
    );

/** what each rating means, as TAGGING.md puts it */
const meanings: Record<Historicity, string> = {
    established: 'Strong independent historical or archaeological evidence.',
    probable: 'Substantial evidence, although some uncertainty remains.',
    plausible:
        'Consistent with the historical setting but not independently established.',
    disputed: 'Significant disagreement over whether it happened at all.',
    undetermined: 'Too little known to say even whether it fits its setting.',
    na: "Historicity doesn't apply here.",
};

/** an entry's collection, if it's part of one, and its own parts, if it's one */
export type Kin = {
    whole?: Dated;
    parts: Dated[];
    line?: string;
    /** the story threads it's on, but for any being followed */
    paths: Pathed[];
    following?: Following;
};

/** a story thread an entry is on, and which of its stops it is */
export type Pathed = {
    title: string;
    at: number;
    of: number;
    follow: () => void;
};

/** a promise a milestone's covenant makes, as its panel lists it: where it's kept, if it is yet */
export type Promised = { title: string; to?: Dated; open: () => void };

/** a promise kept, as its panel tells it: none `to` while it's still to come */
export type Kept = {
    id: string;
    title: string;
    /** the covenant's name */
    covenant: string;
    note?: string;
    from: Dated;
    to?: Dated;
    verses: Span[];
    cite: string[];
};

/** the story thread being followed, from an entry's place on it: `at` is 0 when it's not a stop */
export type Following = {
    title: string;
    at: number;
    of: number;
    says?: string;
    back?: Dated;
    on?: Dated;
    go: (e: Dated) => void;
    /** see it all */
    whole: () => void;
    leave: () => void;
};

export type Panel = {
    node: HTMLElement;
    /** the Scarlet Thread, popped out beside the panel */
    thread: HTMLElement;
    /** the tab on the panel's edge that opens the thread */
    tab: HTMLElement;
    /** a passage opened from the panel, in the thread's place */
    reader: HTMLElement;
    /** show an event, or hide the panel */
    show: (e: Dated | undefined) => void;
    /** open the reader for itself, or close it */
    bible: () => void;
    /** open a passage in the reader, with no entry needed */
    read: (span: Span) => void;
    /** tell of a lens's milestone: its story, its part in the whole, and its sources */
    mark: (m: Milestone, lens?: string, promises?: Promised[]) => void;
    /** tell of a promise kept */
    keep: (k: Kept) => void;
    /** tell of a person or place */
    tell: (c: Card) => void;
    /** who and where the entry shown is tagged with */
    tags: () => Set<string>;
    /** how boxes slide and fade, for a reader elsewhere */
    motion: Motion;
};

/** the Scarlet Thread's mark, as drawn: one thread, looping and running on */
const mark =
    'M5.00012 39.1569C81.0001 133.157 225 74.6567 165.5 16.1568C97.1323 -51.0619 6.11676 206.142 189 237.157C274.5 251.657 332 175.157 274.5 117.657C217 60.1568 60.0001 185.157 126.5 426.157';
/** how many lengths it's drawn in, each a little finer, so it tapers to its end */
const tapers = 16;
const logo = `<svg viewBox="-30 -30 363 492" aria-hidden="true">${Array.from(
    { length: tapers },
    (_, i) =>
        `<path d="${mark}" pathLength="100" stroke-dasharray="${100 / tapers + 1} 200" stroke-dashoffset="${(-i * 100) / tapers}" stroke-width="${52 - (i * 22) / (tapers - 1)}"/>`,
).join('')}</svg>`;

/** a link written in the text as [text](url) */
const written = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;

/** a link out, opening in a new tab */
const out = (
    className: string,
    href: string,
    ...body: (Node | string)[]
): HTMLAnchorElement => {
    const a = el('a', className, ...body);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = href;
    return a;
};

/** plain text with its verse references made links */
type Verses = (text: string) => (Node | string)[];

/** text with its written links made real, each a short inline link to what it cites */
const rich = (text: string, verses: Verses): (Node | string)[] => {
    const nodes: (Node | string)[] = [];
    let last = 0;
    for (const m of text.matchAll(written)) {
        const [all, label, href] = m;
        nodes.push(...verses(text.slice(last, m.index)));
        nodes.push(
            URL.canParse(href!)
                ? out(
                      'st-panel-ref',
                      href!,
                      label!,
                      el('span', 'st-panel-ref-mark', '↗'),
                  )
                : label!,
        );
        last = m.index + all.length;
    }
    nodes.push(...verses(text.slice(last)));
    return nodes;
};

/** a block of text, its blank lines kept as paragraph breaks, and a run of lines each
 * starting '1. ' made a numbered list */
export const paragraphs = (
    text: string,
    className: string,
    verses: Verses,
): HTMLElement[] =>
    text.split(/\n\s*\n/).map((p) => {
        const lines = p.trim().split(/\s*\n\s*/);
        return lines.every((l) => /^\d+\.\s/.test(l))
            ? el(
                  'ol',
                  `${className} st-panel-list`,
                  ...lines.map((l) =>
                      el('li', '', ...rich(l.replace(/^\d+\.\s+/, ''), verses)),
                  ),
              )
            : el(
                  'p',
                  className,
                  ...rich(p.replace(/\s*\n\s*/g, ' ').trim(), verses),
              );
    });

const section = (label: string, ...body: (Node | string)[]): HTMLElement =>
    el('section', 'st-panel-part', el('h3', 'st-panel-label', label), ...body);

const still = matchMedia('(prefers-reduced-motion: reduce)');
const token = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** a motion token's length in ms, or none when motion is reduced */
const ms = (name: string): number => (still.matches ? 0 : time(token(name)));

/** how far a sheet is dragged before it lets go, or grows */
const pull = 80;

export const panel = (
    books: Book[],
    tagViews: TagView[],
    lenses: Lens<number>[],
    close: () => void,
    kin: (e: Dated) => Kin,
    /** pick an entry and bring it into sight, a collection opened */
    visit: (e: Dated) => void,
    /** the entries a person or place is in, in order */
    appears: (id: string) => Dated[],
    cards: Card[],
    /** where the places are */
    spots: Spot[],
): Panel => {
    const byOrder = new Map(books.map((b) => [b.order, b]));
    const textLenses = lenses.filter((l) => l.over === 'text');
    const grip = el('div', 'st-panel-grip');
    const body = el('div', 'st-panel-body');
    const node = el('aside', 'st-panel', grip, body);
    node.hidden = true;
    const threadBody = el('div', 'st-thread-body');
    const thread = el('aside', 'st-thread', threadBody);
    thread.hidden = true;
    // takes focus when clicked, so the keys scroll it
    node.tabIndex = -1;

    // a phone's sheet: dragged down to close, up to grow, or tapped to grow and shrink
    let held: number | undefined;
    grip.addEventListener('pointerdown', (e) => {
        grip.setPointerCapture(e.pointerId);
        held = e.clientY;
        node.classList.add('st-held');
    });
    grip.addEventListener('pointermove', (e) => {
        if (held === undefined) return;
        const dy = e.clientY - held;
        node.style.transform = dy > 0 ? `translateY(${dy}px)` : '';
    });
    const letGo = (e: PointerEvent): void => {
        if (held === undefined) return;
        const dy = e.clientY - held;
        held = undefined;
        node.classList.remove('st-held');
        node.style.transform = '';
        const tall = node.classList.contains('st-tall');
        if (dy > pull && !tall) close();
        else if (dy > pull / 2) node.classList.remove('st-tall');
        else if (dy < -pull / 2) node.classList.add('st-tall');
        else if (Math.abs(dy) < 6) node.classList.toggle('st-tall');
    };
    grip.addEventListener('pointerup', letGo);
    grip.addEventListener('pointercancel', letGo);

    /** the id shown, so a redraw of the same entry doesn't fade */
    let current: string | undefined;

    const fade = (box: HTMLElement): void => {
        box.animate(
            [
                { opacity: 0, transform: 'translateY(4px)' },
                { opacity: 1, transform: 'none' },
            ],
            { duration: ms('--st-calm'), easing: token('--st-ease-out') },
        );
    };

    /** false when it was already in */
    const slideIn = (box: HTMLElement): boolean => {
        if (box.classList.contains('st-shown')) return false;
        box.hidden = false;
        // from where it waits, so it slides rather than appears
        void box.offsetWidth;
        box.classList.add('st-shown');
        return true;
    };

    /** slide out, then hide once it's gone */
    const slideOut = (box: HTMLElement): void => {
        if (!box.classList.contains('st-shown')) return;
        box.classList.remove('st-shown');
        void Promise.allSettled(
            box.getAnimations().map((a) => a.finished),
        ).then(() => {
            if (!box.classList.contains('st-shown')) box.hidden = true;
        });
    };

    /** slide in, or fade new contents in if it's already open */
    const open = (id: string): void => {
        passage.node.classList.remove('st-alone');
        if (!slideIn(node) && id !== current) fade(body);
    };

    /** the entry shown, to hand back its thread when a passage closes */
    let shown: Dated | undefined;
    const passage = reader(books, { slideIn, slideOut, fade }, () => {
        if (shown) pop(shown, false);
    });
    /** a phone has room above the sheet for only one of them */
    const narrow = matchMedia('(max-width: 639px)');
    const read = (span: Span): void => {
        if (narrow.matches) slideOut(thread);
        // beside the thread, if it's out, so both stay in sight
        else if (!passage.open())
            passage.node.classList.toggle(
                'st-beside',
                thread.classList.contains('st-shown'),
            );
        passage.read(span);
    };
    const bible = (): void => {
        if (!passage.open()) {
            if (narrow.matches) slideOut(thread);
            const alone = !node.classList.contains('st-shown');
            passage.node.classList.toggle('st-alone', alone);
            passage.node.classList.toggle(
                'st-beside',
                !alone && thread.classList.contains('st-shown'),
            );
        }
        passage.toggle();
    };
    /** who and where the entry shown is tagged with, the way back to it, and what it's called */
    let tags = new Set<string>();
    let home: { title: string; back: () => void } | undefined;
    const told = (e: Dated | undefined, back: () => void): void => {
        tags = new Set(e ? [...e.people, ...e.places] : []);
        home = e && { title: e.title, back };
    };
    const links = linker(books, read);
    /** prose made live */
    const para = (text: string, className: string): HTMLElement[] =>
        paragraphs(text, className, links);

    // the tab on the panel's edge that opens the thread, there only when the entry has one
    const tab = button('', () => toggle(), 'st-thread-tab');
    tab.innerHTML = logo;
    tab.setAttribute('aria-label', 'Scarlet Thread');
    tab.setAttribute('aria-pressed', 'false');
    tab.title = 'Scarlet Thread';
    tab.hidden = true;
    /** whether the thread is wanted out, kept from entry to entry */
    let wanted = false;
    const toggle = (): void => {
        wanted = !wanted;
        tab.setAttribute('aria-pressed', String(wanted));
        if (shown) pop(shown, false);
    };

    /** the Scarlet Thread beside the panel, when it's asked for */
    const pop = (e: Dated, fresh: boolean): void => {
        if (!e.thread) {
            slideOut(tab);
            return slideOut(thread);
        }
        slideIn(tab);
        if (!wanted) return slideOut(thread);
        threadBody.replaceChildren(
            el('h3', 'st-panel-label', 'Scarlet Thread'),
            e.messianic
                ? el(
                      'div',
                      'st-messianic',
                      el('h4', 'st-messianic-label', 'Messianic'),
                      ...para(e.messianic, 'st-messianic-text'),
                  )
                : '',
            ...para(e.thread, 'st-panel-text'),
        );
        if (!slideIn(thread) && fresh) fade(threadBody);
    };

    const shut = (): void => {
        current = undefined;
        shown = undefined;
        home = undefined;
        passage.shut();
        slideOut(thread);
        slideOut(tab);
        node.classList.remove('st-tall');
        node.style.transform = '';
        slideOut(node);
    };

    /** each view's place for the event, only where its tags give one */
    const places = (e: Dated): [string, string][] => {
        const tags = e.tags ?? [];
        const fromText = textLenses.flatMap((l): [string, string][] => {
            const range = l.ranges.find((r) =>
                tags.includes(`${l.id}/${r.id}`),
            );
            return range ? [[l.title, range.title]] : [];
        });
        const fromTags = tagViews.flatMap((v): [string, string][] => {
            const titles = v.tags
                .filter((t) => tags.includes(`${v.id}/${t.id}`))
                .map((t) => t.title);
            return titles.length ? [[v.title, titles.join(', ')]] : [];
        });
        return [...fromText, ...fromTags];
    };

    const source = (cite: string): HTMLElement =>
        /^https?:\/\//.test(cite) && URL.canParse(cite)
            ? el('li', '', out('st-panel-link', cite, new URL(cite).hostname))
            : el('li', '', cite);

    /** the folds just drawn, to unfold any short enough to need none */
    let folds: [HTMLElement, HTMLButtonElement][] = [];

    /** a long block shown in part, with a button to read the rest */
    const fold = (body: HTMLElement[]): HTMLElement[] => {
        const box = el('div', 'st-panel-fold', ...body);
        const more = button(
            '… Read more',
            () => {
                const from = box.offsetHeight;
                const opening = box.classList.toggle('st-open');
                more.textContent = opening ? 'Show less' : '… Read more';
                const time = ms('--st-calm');
                box.animate(
                    [
                        { height: `${from}px` },
                        { height: `${box.offsetHeight}px` },
                    ],
                    {
                        duration: opening ? time : (time * 2) / 3,
                        easing: token(
                            opening ? '--st-ease-out' : '--st-ease-in',
                        ),
                    },
                );
            },
            'st-panel-more',
        );
        folds.push([box, more]);
        return [box, more];
    };

    // drawn in CSS, so it sits dead centre whatever the font
    const closer = button('', close, 'st-btn st-panel-close');
    closer.setAttribute('aria-label', 'Close');

    const link = (e: Dated): HTMLButtonElement =>
        button(e.title, () => visit(e), 'st-panel-entry');

    /** where an entry stands on the thread being followed, and the ways along it */
    const followed = (f: Following): HTMLElement => {
        const step = (to: Dated | undefined, side: string): HTMLElement =>
            to
                ? button(
                      to.title,
                      () => f.go(to),
                      `st-reader-step st-reader-${side}`,
                  )
                : el('span');
        return el(
            'section',
            'st-follow',
            el(
                'h3',
                'st-panel-label st-follow-name',
                f.title,
                el(
                    'span',
                    'st-follow-at',
                    f.at ? `${f.at} of ${f.of}` : `${f.of} stops`,
                ),
            ),
            ...(f.says ? para(f.says, 'st-follow-says') : []),
            el(
                'nav',
                'st-follow-steps',
                step(f.back, 'back'),
                step(f.on, 'on'),
            ),
            el(
                'div',
                'st-follow-foot',
                button('See the whole thread', f.whole, 'st-panel-more'),
                button('Stop following', f.leave, 'st-panel-more'),
            ),
        );
    };

    const show = (e: Dated | undefined): void => {
        if (!e) return shut();
        open(e.id);
        const same = e.id === current;
        // a passage belongs to the entry it was opened from
        if (!same) passage.shut();
        if (!passage.open() || !narrow.matches) pop(e, !same);
        // one that stays makes way for the thread
        if (passage.open())
            passage.node.classList.toggle(
                'st-beside',
                thread.classList.contains('st-shown'),
            );
        current = e.id;
        shown = e;
        told(e, () => show(e));
        const { whole, parts, line, paths, following } = kin(e);
        const cites = typeof e.cite === 'string' ? [e.cite] : (e.cite ?? []);
        const rating = e.historicity;
        // an undated entry shows one only when it's rated
        const agreement = e.back === undefined ? agreementOf(e) : e.agreement;
        const where = places(e);
        folds = [];
        body.replaceChildren(
            el(
                'header',
                'st-panel-head',
                el(
                    'div',
                    '',
                    parts.length
                        ? el(
                              'p',
                              'st-panel-label st-panel-kind',
                              `Collection of ${parts.length} event${parts.length === 1 ? '' : 's'}`,
                          )
                        : '',
                    el('h2', 'st-panel-title', e.title),
                ),
                closer,
            ),
            el('p', 'st-panel-date', dateText(e)),
            line ? el('p', 'st-panel-line', line) : '',
            following ? followed(following) : '',
            ...(e.description
                ? para(e.description, 'st-panel-description')
                : []),
            whole ? el('p', 'st-panel-whole', 'Part of ', link(whole)) : '',
            parts.length
                ? section(
                      'Events',
                      el(
                          'ul',
                          'st-panel-parts',
                          ...parts.map((x) => el('li', '', link(x))),
                      ),
                  )
                : '',
            paths.length
                ? section(
                      'Follow the story',
                      el(
                          'ul',
                          'st-panel-parts',
                          ...paths.map((p) =>
                              el(
                                  'li',
                                  '',
                                  button(p.title, p.follow, 'st-panel-entry'),
                                  el(
                                      'span',
                                      'st-follow-at',
                                      `${p.at} of ${p.of}`,
                                  ),
                              ),
                          ),
                      ),
                  )
                : '',
            rating
                ? rated(
                      'Historicity',
                      `st-h-${rating}`,
                      historicities[rating],
                      meanings[rating],
                      ...(e.evidence
                          ? fold(para(e.evidence, 'st-panel-text'))
                          : []),
                  )
                : '',
            // its own words come later; for now, where it sits in each view
            where.length
                ? section(
                      'The big picture',
                      el(
                          'dl',
                          'st-panel-places',
                          ...where.flatMap(([view, place]) => [
                              el('dt', '', view),
                              el('dd', '', place),
                          ]),
                      ),
                  )
                : '',
            agreement
                ? rated(
                      'The date',
                      `st-d-${agreement}`,
                      agreements[agreement],
                      agreed[agreement],
                      ...(e.basis ? fold(para(e.basis, 'st-panel-text')) : []),
                  )
                : e.basis
                  ? section('The date', ...fold(para(e.basis, 'st-panel-text')))
                  : '',
            e.note ? section('Note', ...para(e.note, 'st-panel-text')) : '',
            e.verses.length
                ? section(
                      'Passages',
                      el(
                          'ul',
                          'st-panel-passages',
                          ...e.verses.map((s) =>
                              el(
                                  'li',
                                  '',
                                  button(
                                      spanLabel(s, byOrder),
                                      () => read(s),
                                      'st-panel-verse',
                                  ),
                              ),
                          ),
                      ),
                  )
                : '',
            cites.length
                ? section(
                      'Sources',
                      el('ul', 'st-panel-sources', ...cites.map(source)),
                  )
                : '',
        );
        // a fold with nothing hidden needs no button
        for (const [box, more] of folds)
            if (box.scrollHeight <= box.clientHeight + 2) {
                box.classList.add('st-open');
                more.hidden = true;
            }
        if (!same) node.scrollTop = 0;
    };

    const mark = (
        m: Milestone,
        lens?: string,
        promises: Promised[] = [],
    ): void => {
        const f = m.flag;
        if (!f) return;
        told(undefined, () => {});
        home = { title: f.title, back: () => mark(m, lens, promises) };
        const id = ` milestone ${f.id}`;
        open(id);
        const same = id === current;
        if (!same) passage.shut();
        // a milestone has no thread of its own
        slideOut(tab);
        slideOut(thread);
        current = id;
        shown = undefined;
        folds = [];
        body.replaceChildren(
            el(
                'header',
                'st-panel-head',
                el('h2', 'st-panel-title', f.title),
                closer,
            ),
            el('p', 'st-panel-date', lens ? `${lens} milestone` : 'Milestone'),
            ...(f.description
                ? para(f.description, 'st-panel-description')
                : []),
            m.e ? el('p', 'st-panel-whole', 'Flies from ', link(m.e)) : '',
            f.significance
                ? section(
                      'Its place in the story',
                      ...para(f.significance, 'st-panel-text'),
                  )
                : '',
            promises.length
                ? section(
                      'Promises',
                      el(
                          'ul',
                          'st-panel-parts',
                          ...promises.map((p) =>
                              el(
                                  'li',
                                  '',
                                  button(p.title, p.open, 'st-panel-entry'),
                                  el(
                                      'span',
                                      'st-panel-kept',
                                      p.to
                                          ? `kept at ${p.to.title}`
                                          : 'still to come',
                                  ),
                              ),
                          ),
                      ),
                  )
                : '',
            m.span
                ? section(
                      'Passages',
                      el(
                          'ul',
                          'st-panel-passages',
                          el(
                              'li',
                              '',
                              button(
                                  spanLabel(m.span, byOrder),
                                  () => read(m.span!),
                                  'st-panel-verse',
                              ),
                          ),
                      ),
                  )
                : '',
            f.cite?.length
                ? section(
                      'Sources',
                      el('ul', 'st-panel-sources', ...f.cite.map(source)),
                  )
                : '',
        );
        if (!same) node.scrollTop = 0;
    };

    /** tell of a promise kept: where it was made, where it's kept, and how */
    const keep = (k: Kept): void => {
        told(undefined, () => {});
        home = { title: k.title, back: () => keep(k) };
        const id = ` arc ${k.id}`;
        open(id);
        const same = id === current;
        if (!same) passage.shut();
        slideOut(tab);
        slideOut(thread);
        current = id;
        shown = undefined;
        folds = [];
        body.replaceChildren(
            el(
                'header',
                'st-panel-head',
                el('h2', 'st-panel-title', k.title),
                closer,
            ),
            el(
                'p',
                'st-panel-date',
                `${k.covenant} · ${k.to ? 'a promise kept' : 'still to come'}`,
            ),
            ...(k.note ? para(k.note, 'st-panel-description') : []),
            el('p', 'st-panel-whole', 'Promised at ', link(k.from)),
            k.to ? el('p', 'st-panel-whole', 'Kept at ', link(k.to)) : '',
            k.verses.length
                ? section(
                      'Passages',
                      el(
                          'ul',
                          'st-panel-passages',
                          ...k.verses.map((s) =>
                              el(
                                  'li',
                                  '',
                                  button(
                                      spanLabel(s, byOrder),
                                      () => read(s),
                                      'st-panel-verse',
                                  ),
                              ),
                          ),
                      ),
                  )
                : '',
            k.cite.length
                ? section(
                      'Sources',
                      el('ul', 'st-panel-sources', ...k.cite.map(source)),
                  )
                : '',
        );
        if (!same) node.scrollTop = 0;
    };

    /** tell of a person or place, with the way back to what named them */
    const card = (c: Card): void => {
        const from = home;
        const down = node.scrollTop;
        const id = ` card ${c.id}`;
        if (current === id) return;
        open(id);
        passage.shut();
        slideOut(tab);
        slideOut(thread);
        current = id;
        shown = undefined;
        folds = [];
        const back = (): void => {
            from?.back();
            node.scrollTop = down;
        };
        // a card it names in turn leads back here
        home = {
            title: c.title,
            back: () => {
                home = from;
                card(c);
            },
        };
        const list = appears(c.id);
        /** each event's row, to point out from the map */
        const rows = new Map(
            list.map((e) => [e.id, el('li', '', link(e))] as const),
        );
        const events = el('ul', 'st-panel-parts', ...rows.values());
        const map = chart({
            spots,
            of: whereabouts(c, list),
            home: c.place ? c.id : undefined,
            cardOf: (id) => cards.find((x) => x.id === id),
            open: card,
            light: (some) => {
                events.classList.toggle('st-some', !!some);
                for (const [x, row] of rows)
                    row.classList.toggle('st-lit', !!some?.includes(x));
            },
            press: (some) =>
                rows.get(some[0] ?? '')?.scrollIntoView({
                    block: 'center',
                    behavior: still.matches ? 'auto' : 'smooth',
                }),
        });
        if (map && !c.place)
            for (const [x, row] of rows) {
                const on = (): void => map.light(x);
                const off = (): void => map.light(undefined);
                row.addEventListener('pointerenter', on);
                row.addEventListener('focusin', on);
                row.addEventListener('pointerleave', off);
                row.addEventListener('focusout', off);
            }
        body.replaceChildren(
            from
                ? button(from.title, back, 'st-reader-step st-reader-back')
                : '',
            el(
                'header',
                'st-panel-head',
                el('h2', 'st-panel-title', c.title),
                closer,
            ),
            // somewhere is first of all where it is
            (c.place && map?.node) || '',
            c.is ? el('p', 'st-panel-date', c.is) : '',
            ...(c.about ? para(c.about, 'st-panel-description') : []),
            ...sketched(c, links, (x) => {
                const o = cards.find((y) => y.id === x);
                return o && (() => card(o));
            }),
            (!c.place && map?.node) || '',
            list.length ? section('Events', events) : '',
        );
        node.scrollTop = 0;
    };

    return {
        node,
        thread,
        tab,
        reader: passage.node,
        show,
        bible,
        read,
        mark,
        keep,
        tell: card,
        tags: () => tags,
        motion: { slideIn, slideOut, fade },
    };
};
