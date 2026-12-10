// A wheel of a few words to pick one from: the one picked faces you, its neighbours curving away
// above and below. Scroll it, drag it, tap a neighbour or use the arrows

import { el } from './dom.ts';

export type Option = { id: string; title: string };

export type Wheel = {
    node: HTMLElement;
    /** give it other words; nothing happens if they're the ones it has */
    fill: (options: Option[], value: string) => void;
};

/** how far a press may stray and still be a tap */
const slop = 4;
/** the scrolling that turns it by one, and how long before it turns again */
const notch = 30;
const rest = 160;
/** the pace it settles at, in ms */
const settle = 60;
/** a word's height, in the wheel's own text size: as style.css has it */
const step = 1.05;

const still = matchMedia('(prefers-reduced-motion: reduce)');

export const wheel = (
    label: string,
    options: Option[],
    value: string,
    onPick: (id: string) => void,
): Wheel => {
    const node = el('div', 'st-wheel');
    node.setAttribute('role', 'spinbutton');
    node.setAttribute('aria-label', label);
    node.title = label;

    let all: Option[] = [];
    let words: HTMLElement[] = [];
    /** the word picked, and where the wheel has turned to on its way there */
    let at = 0;
    let pos = 0;
    let frame = 0;
    let last = 0;

    /** each word's width, known once it's on screen */
    let widths: number[] = [];
    const sized = new ResizeObserver(() => {
        widths = words.map((w) => w.offsetWidth);
        paint();
    });

    const paint = (): void => {
        // as wide as the word in front, easing from one to the next
        const under = Math.max(0, Math.min(all.length - 1, Math.floor(pos)));
        const a = widths[under];
        const b = widths[under + 1] ?? a;
        if (a && b) {
            const wide = a + (b - a) * Math.max(0, Math.min(1, pos - under));
            node.style.setProperty('--st-wide', `${wide.toFixed(1)}px`);
        }
        words.forEach((w, i) => {
            const d = i - pos;
            w.style.setProperty('--st-at', d.toFixed(3));
            w.style.setProperty('--st-off', Math.abs(d).toFixed(3));
            w.style.visibility = Math.abs(d) < 1.5 ? '' : 'hidden';
        });
    };

    const stop = (): void => {
        cancelAnimationFrame(frame);
        frame = 0;
    };
    const tick = (now: number): void => {
        pos += (at - pos) * (1 - Math.exp(-Math.min(now - last, 64) / settle));
        last = now;
        if (Math.abs(at - pos) < 0.005) pos = at;
        frame = pos === at ? 0 : requestAnimationFrame(tick);
        paint();
    };
    const roll = (): void => {
        if (still.matches) {
            pos = at;
            paint();
        } else if (!frame) {
            last = performance.now();
            frame = requestAnimationFrame(tick);
        }
    };

    const tell = (): void => {
        node.setAttribute('aria-valuemin', '1');
        node.setAttribute('aria-valuemax', String(all.length));
        node.setAttribute('aria-valuenow', String(at + 1));
        node.setAttribute('aria-valuetext', all[at]?.title ?? '');
    };

    const turn = (i: number): void => {
        const to = Math.max(0, Math.min(all.length - 1, i));
        const fresh = to !== at;
        at = to;
        tell();
        roll();
        if (fresh) onPick(all[at]!.id);
    };

    const fill = (next: Option[], id: string): void => {
        const i = Math.max(
            0,
            next.findIndex((o) => o.id === id),
        );
        if (
            i === at &&
            next.length === all.length &&
            next.every((o, k) => o.id === all[k]!.id)
        )
            return;
        stop();
        all = next;
        at = pos = i;
        words = all.map((o) => el('span', 'st-wheel-word', o.title));
        node.replaceChildren(...words);
        sized.disconnect();
        widths = [];
        for (const w of words) sized.observe(w);
        // one word has nowhere to turn
        const fixed = all.length < 2;
        node.classList.toggle('st-fixed', fixed);
        node.tabIndex = fixed ? -1 : 0;
        node.setAttribute('aria-readonly', String(fixed));
        tell();
        paint();
    };

    let gathered = 0;
    let turned = 0;
    node.addEventListener(
        'wheel',
        (e) => {
            if (all.length < 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY))
                return;
            e.preventDefault();
            if (e.timeStamp - turned < rest) return;
            gathered += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
            if (Math.abs(gathered) < notch) return;
            turn(at + Math.sign(gathered));
            gathered = 0;
            turned = e.timeStamp;
        },
        { passive: false },
    );

    let held: { y: number; from: number; moved: boolean } | undefined;
    node.addEventListener('pointerdown', (e) => {
        if (all.length < 2 || e.button) return;
        node.setPointerCapture(e.pointerId);
        held = { y: e.clientY, from: pos, moved: false };
    });
    node.addEventListener('pointermove', (e) => {
        if (!held) return;
        const dy = e.clientY - held.y;
        if (Math.abs(dy) > slop) held.moved = true;
        if (!held.moved) return;
        stop();
        const row = parseFloat(getComputedStyle(node).fontSize) * step;
        pos = Math.max(-0.4, Math.min(all.length - 0.6, held.from - dy / row));
        paint();
    });
    node.addEventListener('pointerup', (e) => {
        if (!held) return;
        const { moved } = held;
        held = undefined;
        if (moved) return turn(Math.round(pos));
        const box = node.getBoundingClientRect();
        const y = (e.clientY - box.top) / box.height;
        // the word itself goes on to the next, and round to the first
        turn(y < 0.33 ? at - 1 : y > 0.67 ? at + 1 : (at + 1) % all.length);
    });
    node.addEventListener('pointercancel', () => {
        held = undefined;
        roll();
    });

    node.addEventListener('keydown', (e) => {
        const to =
            e.key === 'ArrowDown' || e.key === 'ArrowRight'
                ? at + 1
                : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
                  ? at - 1
                  : e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? all.length - 1
                      : undefined;
        if (to === undefined || all.length < 2) return;
        e.preventDefault();
        // the arrows are the timeline's too
        e.stopPropagation();
        turn(to);
    });

    fill(options, value);
    return { node, fill };
};
