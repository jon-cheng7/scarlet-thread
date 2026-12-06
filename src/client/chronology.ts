// Settling dates for one chronology: each event takes its date under it, or else its default

import type { Dated, Event } from '../shared/data.ts';

/** the events with a date under a chronology, each settled to that date. Events it gives
 * no date, and that have no default, are left off */
export const under = (events: Event[], chronology: string): Dated[] =>
    events.flatMap((e) => {
        const when = e.dates?.[chronology] ?? e.when;
        return when ? [{ ...e, when }] : [];
    });
