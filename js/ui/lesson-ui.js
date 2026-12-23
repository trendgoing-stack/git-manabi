// 解説テキストの節の本文（blocks）を描画する。

import { h } from './dom.js';
import { rich } from './rich.js';
import { guardedCopy } from './copy.js';
import { branchDiagram } from './diagram-ui.js';
import { renderFigure } from '../figure.js';
import { getEntry } from '../data.js';
import { summaryBlocks } from '../lesson.js';

const NOTE_LABEL = { tip: 'コツ', pitfall: 'つまずきやすい点', caution: '注意' };
const LANG_LABEL = { shell: 'ターミナル', text: 'テキスト' };

const inline = (text) => rich(text, { inline: true });
const title = (text) => (text ? h('p', { class: 'lesson-block-title' }, inline(text)) : null);

/** コピーボタン付きのコード。entryId があれば、その項目が「危険」のときに確認を挟む */
function codeBlock(b) {
  const pre = h('pre', { tabindex: '0' }, h('code', null, b.code));
  return h(
    'figure',
    { class: 'codebox' },
    h(
      'div',
      { class: 'codebox-head' },
      h('span', null, b.caption ? inline(b.caption) : LANG_LABEL[b.lang] ?? 'コード'),
      h('button', { type: 'button', class: 'btn-small', 'aria-label': 'コードをコピー', onclick: () => guardedCopy(getEntry(b.entryId) ?? null, b.code, { selectEl: pre }) }, 'コピー')
    ),
    pre
  );
}

function table(b) {
  return h(
    'div',
    null,
    title(b.title),
    h(
      'div',
      { class: 'table-scroll', role: 'region', 'aria-label': '表', tabindex: '0' },
      h(
        'table',
        { class: 'lesson-table' },
        h('thead', null, h('tr', null, b.header.map((c) => h('th', { scope: 'col' }, inline(c))))),
        h('tbody', null, b.rows.map((r) => h('tr', null, r.map((c) => h('td', null, inline(c))))))
      )
    )
  );
}

/** @param {import('../types.js').Block} b */
function renderBlock(b) {
  switch (b.type) {
    case 'h':
      return h('h2', { class: 'lesson-h', tabindex: '-1' }, inline(b.text));
    case 'p':
      return h('p', null, inline(b.text));
    case 'list':
      return h('div', null, title(b.title), h('ul', { class: 'lesson-list' }, b.items.map((t) => h('li', null, inline(t)))));
    case 'steps':
      return h('div', null, title(b.title), h('ol', { class: 'lesson-list' }, b.items.map((t) => h('li', null, inline(t)))));
    case 'figure':
      return renderFigure(b.figure);
    case 'branch':
      return branchDiagram(b.states, b.note);
    case 'table':
      return table(b);
    case 'code':
      return codeBlock(b);
    case 'note':
      return h('div', { class: `lesson-note is-${b.kind}` }, h('strong', null, b.title ?? NOTE_LABEL[b.kind]), h('span', null, inline(b.text)));
    case 'example':
      return h(
        'div',
        { class: 'lesson-example' },
        title(b.title ?? '考えてみよう'),
        h('p', null, inline(b.text)),
        h('details', null, h('summary', null, '答えを見る'), h('p', null, inline(b.answer)))
      );
    default:
      return null;
  }
}

/**
 * 節の本文。summary が true なら要約表示（まとめ ＋ 要点 ＋ 小見出し・注意書き・図・表・コード）。
 * @param {import('../types.js').TextSection} section
 * @param {boolean} summary
 */
export function renderSectionBody(section, summary) {
  const blocks = summary ? summaryBlocks(section.blocks) : section.blocks;
  return h(
    'div',
    { class: 'lesson-body' },
    summary ? h('p', { class: 'lesson-digest' }, inline(section.digest)) : null,
    h('ul', { class: 'lesson-points', 'aria-label': 'この節の要点' }, section.points.map((p) => h('li', null, inline(p)))),
    blocks.map(renderBlock)
  );
}
