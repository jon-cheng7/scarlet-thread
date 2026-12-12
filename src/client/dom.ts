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
