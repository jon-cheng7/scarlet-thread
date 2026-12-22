// Small DOM helpers

export function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className = '',
    ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
}

export function button(
    text: string,
    onClick: () => void,
    className = 'st-btn',
): HTMLButtonElement {
    const node = el('button', className, text);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
}

/** a CSS time in ms, whether written in ms or s, as the build may shorten it */
export const time = (value: string): number =>
    (parseFloat(value) || 0) * (/\ds\s*$/.test(value) ? 1000 : 1);

/** an SVG shape */
export const shape = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    given: Record<string, string | number>,
): SVGElementTagNameMap[K] => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(given)) node.setAttribute(k, String(v));
    return node;
};

/** an empty drawing this big */
export const drawing = (w: number, h: number): SVGSVGElement =>
    shape('svg', {
        viewBox: `0 0 ${w} ${h}`,
        width: w,
        height: h,
        'aria-hidden': 'true',
    });

/** a style token's value */
export const token = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const still = matchMedia('(prefers-reduced-motion: reduce)');
