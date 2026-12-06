// Moving around: dragging pans both ways, the mouse wheel and pinches zoom about the pointer,
// a trackpad's two-finger scroll pans, and the keys do both. A click picks an event or opens a crowd

import type { Dated as Event } from '../shared/data.ts';
import type { Target, Timeline } from './timeline.ts';
import type { Mover } from './view.ts';

/** how much one wheel notch zooms */
const wheelZoom = 0.0018;
/** how far a press can wander and still count as a click */
const slop = 5;

/** a mouse wheel steps in whole lines; a trackpad scrolls in fine or sideways amounts */
const fromTrackpad = (e: WheelEvent): boolean =>
    e.deltaMode === 0 && (e.deltaX !== 0 || !Number.isInteger(e.deltaY));

/** what the editor hears of clicks: an event picked or let go, or a year clicked on */
export type Hooks = {
    pick?: (e: Event | undefined) => void;
    empty?: (year: number) => void;
};

export const steer = (
    canvas: HTMLCanvasElement,
    timeline: Timeline,
    mover: Mover,
    hooks: Hooks = {},
): void => {
    const local = (e: MouseEvent): [number, number] => {
        const box = canvas.getBoundingClientRect();
        return [e.clientX - box.left, e.clientY - box.top];
    };
    const yearAt = (x: number): number => timeline.scale().year(x);
    const eventOf = (t: Target | undefined): Event | undefined =>
        t && 'e' in t ? t.e : undefined;

    /** pick an event, or zoom in on a crowd until it comes apart */
    const choose = (t: Target | undefined, x: number): void => {
        if (!t || 'e' in t) {
            timeline.focus(eventOf(t));
            hooks.pick?.(eventOf(t));
            if (!t) hooks.empty?.(yearAt(x));
            return;
        }
        const { from, until } = t.years;
        const room = Math.max((until - from) * 0.4, 2);
        mover.go({ from: from - room, until: until + room });
    };

    canvas.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
            const [x] = local(e);
            if (e.ctrlKey) {
                // a trackpad pinch comes as a wheel with ctrl held, in small steps
                mover.zoom(
                    Math.exp(e.deltaY * unit * wheelZoom * 6),
                    yearAt(x),
                );
            } else if (e.shiftKey) {
                mover.pan((e.deltaY * unit) / timeline.scale().perYear, false);
            } else if (fromTrackpad(e)) {
                mover.pan((e.deltaX * unit) / timeline.scale().perYear, false);
                timeline.lift(-e.deltaY * unit);
            } else mover.zoom(Math.exp(e.deltaY * unit * wheelZoom), yearAt(x));
        },
        { passive: false },
    );

    // one pointer drags; two pinch
    const pointers = new Map<number, [number, number]>();
    let pinch = 0;
    let pressed: [number, number] | undefined;
    let moved = false;

    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        pressed = [e.clientX, e.clientY];
        moved = false;
        if (pointers.size === 2) {
            const [a, b] = [...pointers.values()];
            pinch = Math.abs(a![0] - b![0]);
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        const before = pointers.get(e.pointerId);
        if (!before) {
            const t = timeline.hit(...local(e));
            timeline.hover(eventOf(t));
            canvas.style.cursor = t ? 'pointer' : '';
            return;
        }
        if (
            pressed &&
            Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > slop
        ) {
            moved = true;
            canvas.classList.add('st-dragging');
        }
        if (!moved) return;
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        const perYear = timeline.scale().perYear;
        if (pointers.size === 1) {
            mover.pan((before[0] - e.clientX) / perYear, false);
            timeline.lift(e.clientY - before[1]);
            return;
        }
        const [a, b] = [...pointers.values()];
        const apart = Math.abs(a![0] - b![0]);
        if (pinch > 0 && apart > 0) {
            mover.pan((before[0] - e.clientX) / perYear / 2, false);
            const box = canvas.getBoundingClientRect();
            mover.zoom(
                pinch / apart,
                yearAt((a![0] + b![0]) / 2 - box.left),
                false,
            );
        }
        pinch = apart;
    });

    const lift = (e: PointerEvent): void => {
        pointers.delete(e.pointerId);
        pinch = 0;
        if (pointers.size) return;
        canvas.classList.remove('st-dragging');
        // a press that didn't wander is a click: pick what's under it, or let go
        if (!moved && e.type === 'pointerup')
            choose(timeline.hit(...local(e)), local(e)[0]);
        pressed = undefined;
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointerleave', () => timeline.hover(undefined));

    canvas.addEventListener('dblclick', (e) => {
        if (timeline.hit(...local(e))) return;
        mover.zoom(e.shiftKey ? 2.5 : 0.4, yearAt(local(e)[0]));
    });

    window.addEventListener('keydown', (e) => {
        if (
            e.target instanceof HTMLInputElement ||
            e.target instanceof HTMLSelectElement ||
            e.target instanceof HTMLTextAreaElement ||
            e.metaKey ||
            e.ctrlKey
        )
            return;
        const { from, until } = mover.now();
        const centre = (from + until) / 2;
        const span = until - from;
        if (e.key === 'ArrowLeft') mover.pan(-span * 0.25);
        else if (e.key === 'ArrowRight') mover.pan(span * 0.25);
        else if (e.key === 'ArrowUp') timeline.lift(120);
        else if (e.key === 'ArrowDown') timeline.lift(-120);
        else if (e.key === '+' || e.key === '=') mover.zoom(1 / 1.6, centre);
        else if (e.key === '-' || e.key === '_') mover.zoom(1.6, centre);
        else if (e.key === '0' || e.key === 'Home') mover.fit();
        else if (e.key === 'Escape') timeline.focus(undefined);
        else return;
        e.preventDefault();
    });
};
