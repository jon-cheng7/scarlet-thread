// Moving around: dragging pans both ways, scrolling of any kind only ever zooms, about the pointer,
// pinches zoom about the fingers, and the keys do both. A click picks an event or opens a crowd

import type { Dated as Event, Span } from '../shared/data.ts';
import type { Arc, Milestone, Target, Timeline } from './timeline.ts';
import type { Mover } from './view.ts';

/** how much one wheel notch zooms */
const wheelZoom = 0.0018;
/** how far a press can wander and still count as a click */
const slop = 5;
/** how long a drag carries on after letting go, as if still moving, in ms; and how recent its
 * last movement must be to carry at all */
const carry = 140;
const fresh = 60;

export type Way = 'left' | 'right' | 'up' | 'down';

/** what the page hears: an event picked or let go, a year clicked on, and an arrow pressed,
 * which it takes, true, when it moves between events rather than letting the arrow pan */
export type Hooks = {
    pick?: (e: Event | undefined) => void;
    empty?: (year: number) => void;
    step?: (way: Way) => boolean;
    /** read a passage, from a milestone with no entry of its own */
    read?: (span: Span) => void;
    /** tell of a milestone */
    mark?: (m: Milestone) => void;
    /** tell of a promise kept */
    keep?: (a: Arc) => void;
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
        if ('span' in t) return void hooks.read?.(t.span);
        if ('milestone' in t) {
            timeline.focus(undefined);
            return void hooks.mark?.(t.milestone);
        }
        if ('arc' in t) {
            timeline.focus(undefined);
            return void hooks.keep?.(t.arc);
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
            // the year under the pointer stays put. It's read off where the glide is going, not
            // the frame on screen, or notches mid-glide would drift sideways
            const aim = mover.aim();
            const centre =
                aim.from +
                (local(e)[0] / canvas.clientWidth) * (aim.until - aim.from);
            // a trackpad pinch comes as a wheel with ctrl held, in small steps
            const speed = e.ctrlKey ? wheelZoom * 6 : wheelZoom;
            mover.zoom(Math.exp(e.deltaY * unit * speed), centre);
        },
        { passive: false },
    );

    // one pointer drags; two pinch
    const pointers = new Map<number, [number, number]>();
    let pinch = 0;
    let pressed: [number, number] | undefined;
    let moved = false;
    /** a one-finger drag's recent path, as [time, x], for how fast it was going when let go */
    let trail: [number, number][] = [];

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
            timeline.point(...local(e));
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
            mover.pan((before[0] - e.clientX) / perYear, 'follow');
            timeline.lift(e.clientY - before[1]);
            trail.push([e.timeStamp, e.clientX]);
            trail = trail.filter(([t]) => e.timeStamp - t < 100);
            return;
        }
        trail = [];
        const [a, b] = [...pointers.values()];
        const apart = Math.abs(a![0] - b![0]);
        if (pinch > 0 && apart > 0) {
            mover.pan((before[0] - e.clientX) / perYear / 2, 'follow');
            const box = canvas.getBoundingClientRect();
            mover.zoom(
                pinch / apart,
                yearAt((a![0] + b![0]) / 2 - box.left),
                'follow',
            );
        }
        pinch = apart;
    });

    const lift = (e: PointerEvent): void => {
        pointers.delete(e.pointerId);
        pinch = 0;
        if (pointers.size) return;
        canvas.classList.remove('st-dragging');
        // a drag let go while moving carries on a little, and eases to a stop
        const first = trail[0];
        const end = trail[trail.length - 1];
        if (
            moved &&
            first &&
            end &&
            end !== first &&
            e.timeStamp - end[0] < fresh
        ) {
            const pace = (end[1] - first[1]) / (end[0] - first[0]);
            const { from, until } = mover.aim();
            const most = (until - from) / 2;
            const years = (-pace * carry) / timeline.scale().perYear;
            mover.pan(Math.max(-most, Math.min(most, years)));
        }
        trail = [];
        // a press that didn't wander is a click: pick what's under it, or let go
        if (!moved && e.type === 'pointerup')
            choose(timeline.hit(...local(e)), local(e)[0]);
        pressed = undefined;
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointerleave', () => {
        timeline.hover(undefined);
        timeline.point(undefined);
    });

    canvas.addEventListener('dblclick', (e) => {
        const t = timeline.hit(...local(e));
        // a collection's double-click zooms in until it opens
        const r = t && 'e' in t ? timeline.reach(t.e) : undefined;
        if (r) {
            const room = Math.max((r.until - r.from) * 0.2, 1);
            mover.go({ from: r.from - room, until: r.until + room });
        }
        if (t) return;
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
        // up and down inside a panel or a passage scroll it
        if (
            (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
            e.target instanceof Element &&
            e.target.closest('.st-panel, .st-reader')
        )
            return;
        const way = (
            {
                ArrowLeft: 'left',
                ArrowRight: 'right',
                ArrowUp: 'up',
                ArrowDown: 'down',
            } as const
        )[e.key as 'ArrowLeft'];
        if (way && hooks.step?.(way)) {
            e.preventDefault();
            return;
        }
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
        else if (e.key === 'Escape') {
            timeline.focus(undefined);
            hooks.pick?.(undefined);
        } else return;
        e.preventDefault();
    });
};
