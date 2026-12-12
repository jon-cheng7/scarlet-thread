// Light or dark: the system's until it's switched here, then kept for next time. The pages set it
// before anything is drawn

import { time } from './dom.ts';

export type Mode = 'light' | 'dark';

const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** told once the colours have changed */
export const turned = 'st-mode';

export const mode = (): Mode =>
    root.dataset.stMode === 'dark' ? 'dark' : 'light';

const systems = (): Mode => (system.matches ? 'dark' : 'light');

const set = (to: Mode): void => {
    root.dataset.stMode = to;
    window.dispatchEvent(new CustomEvent(turned));
};

system.addEventListener('change', () => {
    if (!localStorage.getItem('st-mode')) set(systems());
});

/** to the other, spreading out from a point. Back at the system's, it follows the system again */
export const flip = (x: number, y: number): void => {
    const to = mode() === 'dark' ? 'light' : 'dark';
    if (to === systems()) localStorage.removeItem('st-mode');
    else localStorage.setItem('st-mode', to);
    if (still.matches || !('startViewTransition' in document)) return set(to);
    const css = getComputedStyle(root);
    const far = Math.hypot(
        Math.max(x, innerWidth - x),
        Math.max(y, innerHeight - y),
    );
    const spread = document.startViewTransition(() => set(to));
    void spread.ready.then(
        () =>
            root.animate(
                {
                    clipPath: [0, far].map(
                        (r) => `circle(${r}px at ${x}px ${y}px)`,
                    ),
                },
                {
                    duration: time(css.getPropertyValue('--st-slow')),
                    easing: css.getPropertyValue('--st-ease').trim(),
                    pseudoElement: '::view-transition-new(root)',
                },
            ),
        // skipped, as in a hidden tab: the colours change all the same
        () => {},
    );
};
