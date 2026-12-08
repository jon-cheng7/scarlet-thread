// Settling dates for one choice of answers: each event takes the date written for its answer,
// or its default, and a date counted from a question's year or another entry is worked out.
// A collection with no date of its own runs from its first part to its last

import type { Choice, DateSpec, Event, Question, When } from './data.ts';

/** the Historical-Critical answers: the first of each question */
export const defaults = (questions: Question[]): Choice =>
    Object.fromEntries(
        questions.flatMap((q) =>
            q.answers[0] ? [[q.id, q.answers[0].id]] : [],
        ),
    );

/** the date an entry writes for a choice: the first of its answers picked, else its default */
export const specOf = (e: Dateable, choice: Choice): DateSpec | undefined => {
    for (const [key, spec] of Object.entries(e.dates ?? {})) {
        const [q, a] = key.split('/');
        if (q !== undefined && choice[q] === a) return spec;
    }
    return e.when;
};

/** the entry time begins with under a choice, if an answer picked says so: creation, for a young earth */
export const startOf = (
    questions: Question[],
    choice: Choice,
): string | undefined =>
    questions
        .map((q) => q.answers.find((a) => a.id === choice[q.id])?.start)
        .find((s) => s !== undefined);

/** anything with dates written the way an entry writes them */
type Dateable = Pick<Event, 'id' | 'when' | 'dates' | 'partOf'>;

/** what went wrong settling a date: a missing anchor, or a loop */
export type Unsettled = { id: string; why: string };

/** every event settled to a date under a choice. Those with none, or counted from
 * something that isn't there, are left off, and said so in `unsettled` if given */
export const under = <E extends Dateable>(
    events: E[],
    questions: Question[],
    choice: Choice,
    unsettled?: Unsettled[],
): (E & { when: When })[] => {
    const byId = new Map(events.map((e) => [e.id, e]));
    const settled = new Map<string, When | undefined>();
    const working = new Set<string>();
    /** the questions each date hangs on: its own answers, what it counts from, its parts */
    const hangs = new Map<string, Set<string>>();
    const own = (e: E): Set<string> =>
        new Set(Object.keys(e.dates ?? {}).map((k) => k.split('/')[0]!));

    const settle = (e: E): When | undefined => {
        if (settled.has(e.id)) return settled.get(e.id);
        if (working.has(e.id)) {
            unsettled?.push({ id: e.id, why: 'its date counts from itself' });
            return undefined;
        }
        working.add(e.id);
        const when = solve(e, specOf(e, choice));
        working.delete(e.id);
        settled.set(e.id, when);
        return when;
    };

    /** a collection's span from its parts, if any of them is dated */
    const whole = (e: E): When | undefined => {
        const members = events.filter((p) => p.partOf === e.id);
        const parts = members.map(settle).filter((w): w is When => !!w);
        if (!parts.length) return undefined;
        hangs.set(
            e.id,
            new Set([
                ...own(e),
                ...members.flatMap((p) => [...(hangs.get(p.id) ?? [])]),
            ]),
        );
        const at = Math.min(...parts.map((w) => w.at));
        const until = Math.max(...parts.map((w) => w.until ?? w.at));
        // it starts at its first part's month, if every part in that year has one
        const first = parts.filter((w) => w.at === at);
        const months = first.flatMap((w) =>
            w.month === undefined ? [] : [w.month],
        );
        return {
            at,
            until: until > at ? until : undefined,
            month:
                months.length < first.length ? undefined : Math.min(...months),
            rough: parts.some((w) => w.rough) || undefined,
            disputed: parts.some((w) => w.disputed) || undefined,
        };
    };

    const solve = (e: E, spec: DateSpec | undefined): When | undefined => {
        if (!spec) return whole(e);
        const { from, before, after, lasting, ...rest } = spec;
        const end = (at: number): number | undefined =>
            rest.until ?? (lasting === undefined ? undefined : at + lasting);
        hangs.set(e.id, own(e));
        if (rest.at !== undefined)
            return { ...rest, at: rest.at, until: end(rest.at) };
        if (from === undefined) {
            unsettled?.push({ id: e.id, why: 'a date needs a year or a from' });
            return undefined;
        }
        const question = questions.find((q) => q.id === from);
        const anchor = byId.get(from);
        const base = question
            ? question.answers.find((a) => a.id === choice[from])?.year
            : anchor && settle(anchor);
        // counted from an entry with no date under these answers: none either, and it joins the story
        if (!base && anchor && !question) return undefined;
        if (!base) {
            unsettled?.push({
                id: e.id,
                why: question
                    ? `the answer picked for '${from}' gives no year`
                    : `nothing dated has the id '${from}'`,
            });
            return undefined;
        }
        const shift = (after ?? 0) - (before ?? 0);
        const moved = (y: number | undefined): number | undefined =>
            y === undefined ? undefined : y + shift;
        hangs.set(
            e.id,
            new Set([
                ...own(e),
                ...(question ? [question.id] : []),
                ...(anchor ? (hangs.get(anchor.id) ?? []) : []),
            ]),
        );
        const bounded =
            rest.earliest !== undefined || rest.latest !== undefined;
        return {
            ...rest,
            // bounds counted along from something else, rather than given for this date
            carried:
                (!bounded &&
                    (base.earliest !== undefined ||
                        base.latest !== undefined) &&
                    (!question || shift !== 0 || lasting !== undefined)) ||
                undefined,
            at: base.at + shift,
            until: end(base.at + shift),
            earliest: rest.earliest ?? moved(base.earliest),
            // a span's latest is its latest end
            latest:
                rest.latest ??
                moved(
                    base.latest === undefined
                        ? undefined
                        : base.latest + (lasting ?? 0),
                ),
            rough: rest.rough || base.rough || undefined,
            // a date that hangs on a question is as disputed as the question
            disputed: rest.disputed || base.disputed || !!question || undefined,
        };
    };

    /** how a date names the answers it hangs on: 'late Exodus' */
    const by = (id: string): string[] | undefined => {
        const on = hangs.get(id);
        const names = questions
            .filter((q) => on?.has(q.id))
            .map((q) => {
                const a = q.answers.find((x) => x.id === choice[q.id]);
                return a?.short ?? a?.title ?? '';
            })
            .filter(Boolean);
        return names.length ? names : undefined;
    };

    return events.flatMap((e) => {
        const when = settle(e);
        return when ? [{ ...e, when: { ...when, by: by(e.id) } }] : [];
    });
};
