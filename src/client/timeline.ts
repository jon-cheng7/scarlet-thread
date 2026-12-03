// The timeline drawn on one canvas: the axis, a band of rows for each lens, then the events.
// Nothing is drawn while the view is still

import type { Event, Lens, LensRange } from '../shared/data.ts';
import { even, type Scale } from './scale.ts';
import { ticks } from './ticks.ts';
import type { View } from './view.ts';

const face = '"Newsreader Variable", Georgia, serif';
const pad = 16;
const axisHeight = 40;
const titleHeight = 26;
const bandRow = 26;
const eventRow = 28;
const sectionGap = 14;

type Ink = {
    paper: string;
    ink: string;
    soft: string;
    rule: string;
    faint: string;
    tint: number;
};

const readInk = (): Ink => {
    const css = getComputedStyle(document.documentElement);
    const v = (name: string): string => css.getPropertyValue(name).trim();
    return {
        paper: v('--st-paper'),
        ink: v('--st-ink'),
        soft: v('--st-ink-soft'),
        rule: v('--st-rule'),
        faint: v('--st-faint'),
        tint: Number(v('--st-tint')) || 0.2,
    };
};

/** items packed into as few rows as keep them from touching, earliest first */
const pack = <T>(
    items: T[],
    from: (t: T) => number,
    until: (t: T) => number,
): T[][] => {
    const rows: { end: number; items: T[] }[] = [];
    for (const t of [...items].sort((a, b) => from(a) - from(b))) {
        const row = rows.find((r) => r.end <= from(t));
        if (row) {
            row.items.push(t);
            row.end = until(t);
        } else rows.push({ end: until(t), items: [t] });
    }
    return rows.map((r) => r.items);
};

/** a hex colour with some see-through */
const alpha = (hex: string, a: number): string => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export type Timeline = {
    draw: (view: View) => void;
    /** the scale for the last view drawn, for turning a pointer into a year */
    scale: () => Scale;
};

export const timeline = (
    canvas: HTMLCanvasElement,
    events: Event[],
    lenses: Lens<number>[],
): Timeline => {
    const ctx = canvas.getContext('2d')!;
    let ink = readInk();
    let view: View = { from: 0, until: 1 };
    let scale = even(view, 1);
    let width = 0;
    let height = 0;

    // lens rows depend only on years, so they're packed once
    const bands = lenses.map((lens) => ({
        lens,
        rows: pack(
            lens.ranges,
            (r) => r.from,
            (r) => r.until,
        ),
    }));

    const widths = new Map<string, number>();
    const measure = (text: string, font: string): number => {
        const key = font + text;
        let w = widths.get(key);
        if (w === undefined) {
            ctx.font = font;
            w = ctx.measureText(text).width;
            widths.set(key, w);
        }
        return w;
    };

    const resize = (): void => {
        const dpr = window.devicePixelRatio || 1;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const title = (text: string, y: number): void => {
        ctx.font = `600 12px ${face}`;
        ctx.fontVariantCaps = 'all-small-caps';
        ctx.letterSpacing = '0.08em';
        ctx.fillStyle = ink.soft;
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(text, pad, y + titleHeight - 8);
        ctx.fontVariantCaps = 'normal';
        ctx.letterSpacing = '0px';
    };

    const axis = (): void => {
        ctx.font = `500 12px ${face}`;
        ctx.textBaseline = 'alphabetic';
        for (const t of ticks(view, width)) {
            const x = Math.round(scale.x(t.year)) + 0.5;
            if (x < -60 || x > width + 60) continue;
            ctx.strokeStyle = t.major ? ink.rule : ink.faint;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, axisHeight - (t.major ? 12 : 7));
            ctx.lineTo(x, height);
            ctx.stroke();
            ctx.fillStyle = t.major ? ink.ink : ink.soft;
            ctx.fillText(t.label, x + 5, axisHeight - 16);
        }
        ctx.strokeStyle = ink.rule;
        ctx.beginPath();
        ctx.moveTo(0, axisHeight + 0.5);
        ctx.lineTo(width, axisHeight + 0.5);
        ctx.stroke();
    };

    const bar = (r: LensRange<number>, y: number): void => {
        // a 2px gap keeps neighbours of one colour apart
        const x0 = scale.x(r.from) + 1;
        const x1 = scale.x(r.until) - 1;
        if (x1 < 0 || x0 > width || x1 - x0 < 1) return;
        const h = bandRow - 6;
        ctx.fillStyle = alpha(r.colour, ink.tint);
        ctx.fillRect(x0, y, x1 - x0, h);
        ctx.fillStyle = r.colour;
        ctx.fillRect(x0, y, x1 - x0, 2);
        const font = `500 14px ${face}`;
        const w = measure(r.title, font);
        // the name stays in sight while the bar runs off the left edge
        const tx = Math.max(x0, 0) + 6;
        if (tx + w > x1 - 4) return;
        ctx.font = font;
        ctx.fillStyle = ink.ink;
        ctx.textBaseline = 'middle';
        ctx.fillText(r.title, tx, y + h / 2 + 1);
    };

    const lensBands = (top: number): number => {
        let y = top;
        for (const { lens, rows } of bands) {
            title(lens.title, y);
            y += titleHeight;
            for (const row of rows) {
                for (const r of row) bar(r, y);
                y += bandRow;
            }
            y += sectionGap;
        }
        return y;
    };

    const eventFont = (e: Event): string =>
        `${e.rank === 1 ? 600 : 400} 15px ${face}`;

    const eventsLane = (top: number): void => {
        title('Events', top);
        const y0 = top + titleHeight;
        // events pack by what they take up on screen, label and all
        type Placed = { e: Event; x0: number; x1: number; start: number };
        const placed: Placed[] = [];
        for (const e of events) {
            const w = e.when;
            const start =
                e.when.until !== undefined
                    ? scale.x(w.at)
                    : scale.x(w.at + 0.5);
            const end = scale.x(w.until ?? w.at + 0.5);
            const fuzzFrom = scale.x(w.earliest ?? w.at);
            const fuzzTo = scale.x((w.latest ?? w.until ?? w.at) + 1);
            const labelEnd = start + 10 + measure(e.title, eventFont(e));
            const x0 = Math.min(start - 5, fuzzFrom);
            const x1 = Math.max(end + 5, labelEnd, fuzzTo) + 12;
            if (x1 < 0 || x0 > width) continue;
            placed.push({ e, x0, x1, start });
        }
        const rows = pack(
            placed,
            (p) => p.x0,
            (p) => p.x1,
        );
        rows.forEach((row, i) => {
            const mid = y0 + i * eventRow + eventRow / 2;
            if (mid > height) return;
            for (const p of row) event(p.e, p.start, mid);
        });
    };

    const event = (e: Event, start: number, mid: number): void => {
        const w = e.when;
        if (w.earliest !== undefined || w.latest !== undefined) {
            const a = scale.x(w.earliest ?? w.at);
            const b = scale.x((w.latest ?? w.until ?? w.at) + 1);
            ctx.fillStyle = ink.faint;
            ctx.fillRect(a, mid - 7, Math.max(b - a, 2), 14);
        }
        ctx.fillStyle = e.rank === 1 ? ink.ink : ink.soft;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1.5;
        if (w.until !== undefined) {
            const end = Math.max(scale.x(w.until), start + 4);
            ctx.beginPath();
            ctx.roundRect(start, mid - 3, end - start, 6, 3);
            if (w.rough) ctx.stroke();
            else ctx.fill();
        } else {
            ctx.beginPath();
            ctx.arc(start, mid, 4, 0, Math.PI * 2);
            if (w.rough) ctx.stroke();
            else ctx.fill();
        }
        ctx.font = eventFont(e);
        ctx.fillStyle = ink.ink;
        ctx.textBaseline = 'middle';
        ctx.fillText(e.title, start + 10, mid + 1);
    };

    const draw = (v: View): void => {
        view = v;
        scale = even(view, width);
        ctx.fillStyle = ink.paper;
        ctx.fillRect(0, 0, width, height);
        axis();
        eventsLane(lensBands(axisHeight + 10));
    };

    resize();
    new ResizeObserver(() => {
        resize();
        draw(view);
    }).observe(canvas);
    matchMedia('(prefers-color-scheme: dark)').addEventListener(
        'change',
        () => {
            ink = readInk();
            draw(view);
        },
    );

    return { draw, scale: () => scale };
};
