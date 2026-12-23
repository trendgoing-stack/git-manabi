// 学ぶタブの解説テキスト：目次 → 章 → 節。
//   #/learn/text ／ #/learn/text/<章id> ／ #/learn/text/<章id>/<節id>

import { h } from '../ui/dom.js';
import { screen } from '../ui/chrome.js';
import { rich } from '../ui/rich.js';
import { toast } from '../ui/toast.js';
import { renderSectionBody } from '../ui/lesson-ui.js';
import { resultRow } from './search.js';
import { db, getEntry, findSection } from '../data.js';
import { flatSections, progress } from '../lesson.js';
import { eligible } from '../quiz.js';
import { getRead, setRead, setLastSection, getSettings, setSetting } from '../storage.js';

export const sectionHref = (x) => `#/learn/text/${x.chapter.id}/${x.section.id}`;

const readMark = (done, total) =>
  h('span', { class: 'read-mark' + (done === total ? ' is-done' : '') }, done === total ? '読了' : `${done}/${total}`);

function notFound(view) {
  view.append(h('div', { class: 'empty' }, h('p', null, 'このテキストは見つかりませんでした。'), h('a', { class: 'btn', href: '#/learn/text' }, '目次へ')));
}

/** 目次 */
export function renderTextIndex() {
  const view = screen({ title: 'テキスト', tab: 'learn', showBack: true, backTo: '/learn' });
  if (!db.texts.length) {
    view.append(h('p', { class: 'empty sub' }, 'テキストを読み込めませんでした。'));
    return;
  }
  const read = getRead();
  view.append(h('p', { class: 'sub lead' }, 'Git と GitHub を最初から順に学べます。気になる章から読んでもかまいません。'));
  for (const part of [...(db.meta?.parts ?? [])].sort((a, b) => a.order - b.order)) {
    const chapters = db.texts.filter((c) => c.part === part.id);
    if (!chapters.length) continue;
    const p = progress(chapters, read);
    view.append(
      h('h2', { class: 'section-title' }, part.title, ' ', h('span', { class: 'sub' }, `読了 ${p.done}/${p.total} 節`)),
      h(
        'ul',
        { class: 'lesson-list-card' },
        chapters.map((c) => {
          const cp = progress([c], read);
          return h(
            'li',
            null,
            h(
              'a',
              { href: `#/learn/text/${c.id}` },
              h('span', { class: 'lesson-row-main' }, h('strong', null, c.title), h('span', { class: 'sub' }, `${c.sections.length} 節・約 ${c.minutes} 分`)),
              readMark(cp.done, cp.total)
            )
          );
        })
      )
    );
  }
}

/** 章 @param {import('../router.js').RouteCtx} ctx */
export function renderTextChapter(ctx) {
  const chapter = db.texts.find((c) => c.id === ctx.params.chapter);
  const view = screen({ title: 'テキスト', tab: 'learn', showBack: true, backTo: '/learn/text' });
  if (!chapter) return notFound(view);
  const read = getRead();
  view.append(
    h('nav', { class: 'lesson-crumb', 'aria-label': '現在の位置' }, h('a', { href: '#/learn/text' }, '目次')),
    h('h1', { class: 'lesson-title' }, chapter.title),
    h('p', null, rich(chapter.summary, { inline: true })),
    h('p', { class: 'sub' }, `${chapter.sections.length} 節・読む時間の目安 約 ${chapter.minutes} 分`),
    h(
      'ul',
      { class: 'lesson-list-card' },
      chapter.sections.map((section) =>
        h(
          'li',
          null,
          h(
            'a',
            { href: sectionHref({ chapter, section }) },
            h('span', { class: 'lesson-row-main' }, section.title),
            h('span', { class: 'read-mark' + (read[section.id] ? ' is-done' : '') }, read[section.id] ? '読了' : '未読')
          )
        )
      )
    )
  );
}

/** 節 @param {import('../router.js').RouteCtx} ctx */
export function renderTextSection(ctx) {
  const found = findSection(ctx.params.section);
  const ok = found && found.chapter.id === ctx.params.chapter;
  const view = screen({ title: 'テキスト', tab: 'learn', showBack: true, backTo: ok ? `/learn/text/${found.chapter.id}` : '/learn/text' });
  if (!ok) return notFound(view);
  const { chapter, section } = found;
  setLastSection(section.id);

  // ---- 要約／詳細（最後の選択を保存する） ----
  let summary = getSettings().learnMode === 'summary';
  const body = h('div');
  const toc = h('div');
  const modes = h(
    'div',
    { class: 'segmented', role: 'tablist', 'aria-label': '表示の詳しさ' },
    [
      { label: '詳細', value: false },
      { label: '要約', value: true },
    ].map((m) =>
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          onclick: () => {
            if (summary === m.value) return;
            summary = m.value;
            setSetting('learnMode', summary ? 'summary' : 'detail');
            drawBody();
          },
        },
        m.label
      )
    )
  );
  const drawBody = () => {
    body.replaceChildren(renderSectionBody(section, summary));
    [...modes.children].forEach((b, i) => b.setAttribute('aria-selected', String((i === 1) === summary)));
    // 小見出しが多い節には、見出しの一覧を付ける
    const heads = [...body.querySelectorAll('.lesson-h')];
    toc.replaceChildren(
      ...(heads.length >= 3
        ? [
            h(
              'details',
              { class: 'lesson-toc' },
              h('summary', null, 'この節の内容'),
              h(
                'ul',
                null,
                heads.map((el) =>
                  h(
                    'li',
                    null,
                    h(
                      'button',
                      {
                        type: 'button',
                        onclick: () => {
                          el.scrollIntoView({ block: 'start' });
                          el.focus({ preventScroll: true });
                        },
                      },
                      el.textContent
                    )
                  )
                )
              )
            ),
          ]
        : [])
    );
  };
  drawBody();

  // ---- 読了 ----
  const mark = h('button', {
    type: 'button',
    onclick: () => {
      const done = !getRead()[section.id];
      if (setRead(section.id, done) && done) toast('読了にしました');
      drawMark();
    },
  });
  const drawMark = () => {
    const done = !!getRead()[section.id];
    mark.className = 'btn btn-block' + (done ? '' : ' btn-primary');
    mark.textContent = done ? '読了を取り消す' : '読んだ';
  };
  drawMark();

  // ---- 関連項目・クイズ・前後の節 ----
  const entries = section.entryIds.map(getEntry).filter(Boolean);
  const quizCount = eligible(db.entries, db.quiz, { entryIds: section.entryIds }).total;
  const flat = flatSections(db.texts);
  const i = flat.findIndex((x) => x.section.id === section.id);
  const nav = (x, label, cls) =>
    x ? h('a', { class: `btn lesson-nav-${cls}`, href: sectionHref(x) }, h('span', { class: 'sub' }, label), h('span', null, x.section.title)) : h('span');

  view.append(
    h('nav', { class: 'lesson-crumb', 'aria-label': '現在の位置' }, h('a', { href: '#/learn/text' }, '目次'), h('span', { 'aria-hidden': 'true' }, '›'), h('a', { href: `#/learn/text/${chapter.id}` }, chapter.title)),
    h('h1', { class: 'lesson-title' }, section.title),
    modes,
    toc,
    body,
    h(
      'div',
      { class: 'action-col lesson-actions' },
      mark,
      quizCount ? h('a', { class: 'btn btn-block', href: `#/learn/quiz?section=${section.id}` }, `この節のクイズを解く（${Math.min(quizCount, 10)}問）`) : null
    ),
    ...(entries.length ? [h('h2', { class: 'section-title' }, 'この節に出てくる項目'), h('ul', { class: 'result-list' }, entries.map(resultRow))] : []),
    h('h2', { class: 'section-title' }, '公式ドキュメント'),
    h('ul', { class: 'link-list' }, section.sources.map((s) => h('li', null, h('a', { href: s.url, target: '_blank', rel: 'noopener' }, `${s.title} ↗`)))),
    h('nav', { class: 'lesson-nav', 'aria-label': '前後の節' }, nav(flat[i - 1], '← 前の節', 'prev'), nav(flat[i + 1], '次の節 →', 'next'))
  );
}
