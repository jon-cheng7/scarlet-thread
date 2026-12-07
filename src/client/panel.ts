// The panel for a picked event: when it was under the chosen answers and why, how sure we can be
// that it happened, where it sits in each view, the collection it's part of or its parts, and where to check it

import {
    historicities,
    type Book,
    type Dated,
    type Historicity,
    type Lens,
    type TagView,
} from '../shared/data.ts';
import { spanLabel } from '../shared/refs.ts';
import { button, el } from './dom.ts';
import { dateText } from './timeline.ts';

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
export type Kin = { whole?: Dated; parts: Dated[] };

export type Panel = {
    node: HTMLElement;
    /** show an event, or hide the panel */
    show: (e: Dated | undefined) => void;
};

/** a block of text, its blank lines kept as paragraph breaks */
const paragraphs = (text: string, className: string): HTMLElement[] =>
    text
        .split(/\n\s*\n/)
        .map((p) => el('p', className, p.replace(/\s*\n\s*/g, ' ').trim()));

const section = (label: string, ...body: (Node | string)[]): HTMLElement =>
    el('section', 'st-panel-part', el('h3', 'st-panel-label', label), ...body);

export const panel = (
    books: Book[],
    tagViews: TagView[],
    lenses: Lens<number>[],
    close: () => void,
    kin: (e: Dated) => Kin,
    /** pick an entry and bring it into sight, a collection opened */
    visit: (e: Dated) => void,
): Panel => {
    const byOrder = new Map(books.map((b) => [b.order, b]));
    const textLenses = lenses.filter((l) => l.over === 'text');
    const node = el('aside', 'st-panel');
    node.hidden = true;
    // takes focus when clicked, so the keys scroll it
    node.tabIndex = -1;

    /** each view's place for the event: from its tags, or from its first passage */
    const places = (e: Dated): [string, string][] => {
        const tags = e.tags ?? [];
        const first = e.verses[0]?.[0];
        const fromText = textLenses.flatMap((l): [string, string][] => {
            const tagged = tags.find((t) => t.startsWith(`${l.id}/`));
            const range = tagged
                ? l.ranges.find((r) => `${l.id}/${r.id}` === tagged)
                : l.ranges.find(
                      (r) =>
                          first !== undefined &&
                          r.from !== undefined &&
                          r.until !== undefined &&
                          r.from <= first &&
                          first <= r.until,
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

    const source = (cite: string): HTMLElement => {
        if (!/^https?:\/\//.test(cite) || !URL.canParse(cite))
            return el('li', '', cite);
        const link = el('a', 'st-panel-link', new URL(cite).hostname);
        link.href = cite;
        link.target = '_blank';
        link.rel = 'noopener';
        link.title = cite;
        return el('li', '', link);
    };

    const link = (e: Dated): HTMLButtonElement =>
        button(e.title, () => visit(e), 'st-panel-entry');

    const show = (e: Dated | undefined): void => {
        node.hidden = !e;
        if (!e) return;
        const { whole, parts } = kin(e);
        const cites = typeof e.cite === 'string' ? [e.cite] : (e.cite ?? []);
        const rated = e.historicity;
        node.replaceChildren(
            el(
                'header',
                'st-panel-head',
                el('h2', 'st-panel-title', e.title),
                button('×', close, 'st-btn st-panel-close'),
            ),
            el('p', 'st-panel-date', dateText(e)),
            e.verses.length
                ? el(
                      'p',
                      'st-panel-verses',
                      e.verses.map((s) => spanLabel(s, byOrder)).join('; '),
                  )
                : '',
            whole
                ? el('p', 'st-panel-whole', 'Part of ', link(whole))
                : '',
            e.significance
                ? el('p', 'st-panel-significance', e.significance)
                : '',
            parts.length
                ? section(
                      'Its parts',
                      button(
                          'Zoom to see its parts',
                          () => visit(e),
                          'st-btn st-panel-zoom',
                      ),
                      el(
                          'ul',
                          'st-panel-parts',
                          ...parts.map((x) => el('li', '', link(x))),
                      ),
                  )
                : '',
            rated
                ? section(
                      'Historicity',
                      el(
                          'p',
                          'st-panel-text',
                          el('strong', '', historicities[rated]),
                          ` ${meanings[rated]}`,
                      ),
                  )
                : '',
            e.basis
                ? section('The date', ...paragraphs(e.basis, 'st-panel-text'))
                : '',
            places(e).length
                ? section(
                      'Where it sits',
                      el(
                          'dl',
                          'st-panel-places',
                          ...places(e).flatMap(([view, place]) => [
                              el('dt', '', view),
                              el('dd', '', place),
                          ]),
                      ),
                  )
                : '',
            e.note
                ? section('Note', ...paragraphs(e.note, 'st-panel-text'))
                : '',
            cites.length
                ? section(
                      'Sources',
                      el('ul', 'st-panel-sources', ...cites.map(source)),
                  )
                : '',
        );
        node.scrollTop = 0;
    };

    return { node, show };
};
