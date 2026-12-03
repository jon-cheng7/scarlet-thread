// Moving around: the wheel and pinches zoom about the pointer, dragging pans, and the keys do both

import type { Timeline } from './timeline.ts';
import type { Mover } from './view.ts';

/** how much one wheel notch zooms */
const wheelZoom = 0.0018;

export const steer = (
    canvas: HTMLCanvasElement,
    timeline: Timeline,
    mover: Mover,
): void => {
    const yearAt = (clientX: number): number =>
        timeline.scale().year(clientX - canvas.getBoundingClientRect().left);

    canvas.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            // lines and pages from a mouse wheel, pixels from a trackpad
            const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
            const sideways = e.shiftKey ? e.deltaY : e.deltaX;
            if (Math.abs(sideways) > Math.abs(e.deltaY) || e.shiftKey) {
                mover.pan((sideways * unit) / timeline.scale().perYear, false);
                return;
            }
            // a trackpad pinch comes as a wheel with ctrl held, in small steps
            const speed = e.ctrlKey ? wheelZoom * 6 : wheelZoom;
            mover.zoom(
                Math.exp(e.deltaY * unit * speed),
                yearAt(e.clientX),
            );
        },
        { passive: false },
    );

    // one pointer drags; two pinch
    const pointers = new Map<number, number>();
    let pinch = 0;

    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, e.clientX);
        canvas.classList.add('st-dragging');
        if (pointers.size === 2) {
            const [a = 0, b = 0] = pointers.values();
            pinch = Math.abs(a - b);
        }
    });

    canvas.addEventListener('pointermove', (e) => {
        const before = pointers.get(e.pointerId);
        if (before === undefined) return;
        pointers.set(e.pointerId, e.clientX);
        const perYear = timeline.scale().perYear;
        if (pointers.size === 1) {
            mover.pan((before - e.clientX) / perYear, false);
            return;
        }
        const [a = 0, b = 0] = pointers.values();
        const apart = Math.abs(a - b);
        if (pinch > 0 && apart > 0) {
            mover.pan((before - e.clientX) / perYear / 2, false);
            mover.zoom(pinch / apart, yearAt((a + b) / 2), false);
        }
        pinch = apart;
    });

    const lift = (e: PointerEvent): void => {
        pointers.delete(e.pointerId);
        pinch = 0;
        if (!pointers.size) canvas.classList.remove('st-dragging');
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);

    canvas.addEventListener('dblclick', (e) =>
        mover.zoom(e.shiftKey ? 2.5 : 0.4, yearAt(e.clientX)),
    );

    window.addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey)
            return;
        const { from, until } = mover.now();
        const centre = (from + until) / 2;
        const span = until - from;
        if (e.key === 'ArrowLeft') mover.pan(-span * 0.25);
        else if (e.key === 'ArrowRight') mover.pan(span * 0.25);
        else if (e.key === '+' || e.key === '=') mover.zoom(1 / 1.6, centre);
        else if (e.key === '-' || e.key === '_') mover.zoom(1.6, centre);
        else if (e.key === '0' || e.key === 'Home') mover.fit();
        else return;
        e.preventDefault();
    });
};
