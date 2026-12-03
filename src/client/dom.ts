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
