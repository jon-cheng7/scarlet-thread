// Years to x on screen and back. All drawing goes through a Scale, so the weighted one can drop in later

import type { View } from './view.ts';

export type Scale = {
    x: (year: number) => number;
    year: (x: number) => number;
    /** pixels a year takes up */
    perYear: number;
};

/** the even scale: every year the same width */
export const even = (view: View, width: number): Scale => {
    const perYear = width / (view.until - view.from);
    return {
        x: (year) => (year - view.from) * perYear,
        year: (x) => view.from + x / perYear,
        perYear,
    };
};
