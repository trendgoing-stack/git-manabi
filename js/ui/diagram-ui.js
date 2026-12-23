// ブランチ図を縦に並べる（詳細画面と解説テキストで共用。横に長い図は図だけ横スクロール）。

import { h } from './dom.js';
import { rich } from './rich.js';
import { renderDiagram } from '../diagram.js';

/**
 * @param {{caption: string, state: import('../types.js').DiagState}[]} states
 * @param {string} [note]
 */
export function branchDiagram(states, note) {
  return h(
    'div',
    { class: 'diagram' },
    states.map((s, i) => [
      i ? h('div', { class: 'diagram-arrow', 'aria-hidden': 'true' }, '↓') : null,
      h('figure', { class: 'diagram-fig' }, h('figcaption', null, s.caption), h('div', { class: 'diagram-scroll' }, renderDiagram(s.state, s.caption))),
    ]),
    note ? h('p', { class: 'diagram-note' }, rich(note, { inline: true })) : null
  );
}
