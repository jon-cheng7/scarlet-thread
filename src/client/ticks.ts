// The axis: which round years get a tick, and how a year reads

import type { Year } from '../shared/data.ts';
import type { View } from './view.ts';

/** a year as people say it: -1445 is '1446 BC', 70 is 'AD 70' */
export const yearLabel = (year: Year): string =>
    year <= 0 ? `${1 - year} BC` : `AD ${year}`;

export type Tick = { year: Year; label: string; major: boolean };

const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/** round BC and AD years across the view, far enough apart for their labels */
export const ticks = (view: View, width: number, gap = 96): Tick[] => {
    const perYear = width / (view.until - view.from);
    const step = steps.find((s) => s * perYear >= gap) ?? 1000;
    const major = step * (step === 25 || step === 250 ? 4 : 5);
    const out: Tick[] = [];
    // BC years are counted down, so round them as BC numbers: 1000 BC, not 1001 BC
    for (
        let bc = Math.ceil((1 - view.until) / step) * step;
        bc <= 1 - view.from;
        bc += step
    )
        if (bc > 0)
            out.push({
                year: 1 - bc,
                label: `${bc} BC`,
                major: bc % major === 0,
            });
    for (
        let ad = Math.max(step, Math.ceil(view.from / step) * step);
        ad <= view.until;
        ad += step
    )
        out.push({ year: ad, label: `AD ${ad}`, major: ad % major === 0 });
    return out;
};
