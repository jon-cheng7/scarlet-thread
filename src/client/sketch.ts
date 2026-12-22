// A person nobody's written a card on: what the text and the dataset know of them. How they're
// first met, their family, and everywhere they're named

import type { Card } from '../shared/data.ts';
import { button, el } from './dom.ts';
import type { Linker } from './prose.ts';

/** the most passages listed before the rest are only counted */
const most = 12;

const part = (label: string, ...body: (Node | string)[]): HTMLElement =>
    el('section', 'st-sketch-part', el('h3', 'st-panel-label', label), ...body);

export const sketched = (
    { sketch }: Card,
    /** makes the references live */
    links: Linker,
    /** a relative's own page, if they have one */
    pageOf: (id: string) => (() => void) | undefined,
): HTMLElement[] => {
    if (!sketch) return [];
    const { also, first, kin, named } = sketch;
    const more = named.length - most;
    return [
        ...(also.length
            ? [part('Also called', el('p', 'st-sketch-named', also.join(', ')))]
            : []),
        part(
            'First mentioned',
            el(
                'p',
                'st-sketch-first',
                `${first.says} `,
                ...links(`(${first.at})`),
            ),
        ),
        ...(kin.length
            ? [
                  part(
                      'Family',
                      el(
                          'dl',
                          'st-panel-places st-sketch-kin',
                          ...kin.flatMap(({ how, who }) => [
                              el('dt', '', how),
                              el(
                                  'dd',
                                  '',
                                  ...who.flatMap(({ id, name }, i) => {
                                      const go = pageOf(id);
                                      return [
                                          i ? ', ' : '',
                                          go
                                              ? button(
                                                    name,
                                                    go,
                                                    'st-panel-verse',
                                                )
                                              : name,
                                      ];
                                  }),
                              ),
                          ]),
                      ),
                  ),
              ]
            : []),
        ...(named.length > 1
            ? [
                  part(
                      `Named in ${named.length} passages`,
                      el(
                          'p',
                          'st-sketch-named',
                          ...links(named.slice(0, most).join('; ')),
                          more > 0 ? ` and ${more} more` : '',
                      ),
                  ),
              ]
            : []),
    ];
};
