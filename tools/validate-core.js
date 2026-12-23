// 辞書データの検証ロジック（DOM に依存しない）。validate.html と validate-cli.mjs から使う。

import { CATEGORIES, TOOLS } from '../js/config.js';
import { extractTerms } from '../js/markup.js';
import { extractPlaceholderKeys } from '../js/builder.js';
import { blockTexts, readingMinutes } from '../js/lesson.js';
import { FIGURE_TYPES } from '../js/figure.js';

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEY_RE = /^[a-z0-9_-]+$/;
const TOOL_IDS = TOOLS.map((t) => t.id);
const CAT_IDS = CATEGORIES.map((c) => c.id);
const DANGERS = ['safe', 'caution', 'danger'];
/** [[用語]] を探すフィールド */
const RICH_FIELDS = ['summary', 'details', 'dangerNote', 'undo', 'alternatives', 'prereq', 'shellNote'];
const MAX_FLOW_DEPTH = 5;
const BLOCK_TYPES = ['h', 'p', 'list', 'steps', 'figure', 'branch', 'table', 'code', 'note', 'example'];
const NOTE_KINDS = ['tip', 'pitfall', 'caution'];
/** コピー前に確認を挟むべきコマンド（コードに書くときは「危険」の項目の entryId が必要） */
const DANGER_CMD_RE = /git reset .*--hard|git clean .*-[a-z]*f|git push .*--force|git restore (?!.*(--staged|--ours|--theirs|--source))/;

/**
 * @typedef {{level: 'error'|'warn', file: string, id: string, msg: string}} Issue
 * @typedef {Object} ValidateInput
 * @property {any} meta
 * @property {{name: string, entries: any[]}[]} entryFiles
 * @property {any[]} flows
 * @property {any[]} glossary
 * @property {any[]} quiz
 * @property {any[]} scenes
 * @property {{name: string, chapter: any}[]} texts  解説テキストの章
 * @property {string[]} loadErrors  読み込めなかったファイル
 */

/**
 * @param {ValidateInput} input
 * @returns {{issues: Issue[], stats: Object<string, number>}}
 */
export function validateAll(input) {
  /** @type {Issue[]} */
  const issues = [];
  const add = (level, file, id, msg) => issues.push({ level, file, id: id ?? '', msg });

  for (const f of input.loadErrors) add('error', f, '', '読み込めないか、JSON として不正です');

  // ---- 用語集 ----
  const terms = new Set();
  const glossary = asArray(input.glossary, 'glossary.json', add);
  glossary.forEach((t, i) => {
    const where = t?.term || `#${i}`;
    if (!isStr(t?.term)) add('error', 'glossary.json', where, 'term がありません');
    if (!isStr(t?.reading)) add('error', 'glossary.json', where, 'reading（ひらがなの読み）がありません');
    else if (!/^[ぁ-ゟー・ー]+$/.test(t.reading)) add('warn', 'glossary.json', where, 'reading はひらがなで書いてください');
    if (!isStr(t?.def)) add('error', 'glossary.json', where, 'def がありません');
    for (const name of [t?.term, ...(t?.aliases || [])].filter(isStr)) {
      if (terms.has(name)) add('error', 'glossary.json', where, `用語・別名「${name}」が重複しています`);
      terms.add(name);
    }
  });

  // ---- エントリ ----
  const ids = new Map(); // id → ファイル名
  const all = [];
  for (const { name, entries } of input.entryFiles) {
    for (const [i, e] of asArray(entries, name, add).entries()) {
      const where = e?.id || `#${i}`;
      if (e?.id && ids.has(e.id)) add('error', name, where, `id が重複しています（${ids.get(e.id)} にもあります）`);
      if (e?.id) ids.set(e.id, name);
      all.push({ file: name, e, where });
    }
  }

  for (const { file, e, where } of all) {
    const err = (msg) => add('error', file, where, msg);
    const warn = (msg) => add('warn', file, where, msg);

    if (!isStr(e.id) || !ID_RE.test(e.id)) err('id は英小文字・数字・ハイフンで書いてください');
    if (!TOOL_IDS.includes(e.tool)) err(`tool が不正です：${e.tool}`);
    else if (!file.includes(e.tool + '.json')) warn(`tool（${e.tool}）とファイル名が一致しません`);
    if (!CAT_IDS.includes(e.category)) err(`category が固定リストにありません：${e.category}`);
    if (!isStr(e.title)) err('title がありません');
    if (!Array.isArray(e.intents) || e.intents.length < 1 || e.intents.length > 5) err('intents は1〜5件にしてください');
    else if (!e.intents.every(isStr)) err('intents に空の要素があります');
    if (!Array.isArray(e.keywords)) err('keywords は配列にしてください');
    if (!isStr(e.summary)) err('summary がありません');
    if (typeof e.details !== 'string') err('details がありません');
    if (!DANGERS.includes(e.danger)) err(`danger が不正です：${e.danger}`);
    if (e.danger && e.danger !== 'safe' && !isStr(e.dangerNote)) err('safe 以外のときは dangerNote を書いてください');
    if (e.danger === 'danger' && !isStr(e.undo)) err('danger のときは undo（元に戻す方法）を書いてください');
    if (e.docUrl != null && !/^https:\/\//.test(e.docUrl)) err('docUrl は https:// で始めてください');
    if (e.tags != null && (!Array.isArray(e.tags) || !e.tags.every(isStr))) err('tags は文字列の配列にしてください');
    if (e.since != null && !/^\d+\.\d+(\.\d+)?$/.test(e.since)) warn('since はバージョン番号だけを書いてください（例：2.23）');

    // 構文とプレースホルダ
    if (e.tool === 'github-web') {
      if (!Array.isArray(e.steps) || e.steps.length === 0) err('github-web には steps が必要です');
      if (e.syntax) warn('github-web で syntax が指定されています');
    } else if (!isStr(e.syntax)) {
      err('syntax がありません');
    }
    if (isStr(e.syntax)) {
      const keys = extractPlaceholderKeys(e.syntax);
      const defs = e.placeholders || [];
      for (const p of defs) {
        if (!isStr(p?.key) || !KEY_RE.test(p.key)) err(`placeholders の key が不正です：${p?.key}`);
        else if (!keys.includes(p.key)) err(`placeholders の <${p.key}> が syntax にありません`);
        if (!isStr(p?.label)) err(`placeholders <${p?.key}> に label がありません`);
        if (!isStr(p?.example)) warn(`placeholders <${p?.key}> に example がありません`);
      }
      for (const k of keys) if (!defs.some((p) => p?.key === k)) err(`syntax の <${k}> が placeholders に定義されていません`);
      if (e.options?.length && !e.syntax.includes('[options]')) err('options があるときは syntax に [options] を書いてください');
    }
    if (e.options != null) {
      if (!Array.isArray(e.options)) err('options は配列にしてください');
      else {
        const flags = e.options.map((o) => o?.flag);
        e.options.forEach((o) => {
          if (!isStr(o?.flag) || !isStr(o?.label)) err('options に flag / label のないものがあります');
          if (flags.filter((f) => f === o?.flag).length > 1) err(`options の flag が重複しています：${o?.flag}`);
          if (o?.value && (!isStr(o.value.label) || !isStr(o.value.example))) err(`options ${o.flag} の value に label / example がありません`);
          for (const c of o?.conflicts || []) if (!flags.includes(c)) err(`options ${o.flag} の conflicts に存在しない flag があります：${c}`);
        });
      }
    }

    // 使用例
    if (e.examples != null) {
      if (!Array.isArray(e.examples)) err('examples は配列にしてください');
      else e.examples.forEach((x, j) => (!isStr(x?.cmd) || !isStr(x?.desc)) && err(`examples[${j}] に cmd / desc がありません`));
    }

    // 関連
    for (const r of e.related || []) {
      if (r === e.id) warn('related に自分自身が入っています');
      else if (!ids.has(r)) err(`related のリンク切れ：${r}`);
    }

    // 用語
    const texts = RICH_FIELDS.map((k) => e[k]).concat(e.steps || [], (e.examples || []).map((x) => x?.desc));
    for (const t of texts.filter(isStr).flatMap(extractTerms)) {
      if (!terms.has(t)) err(`用語集にない [[${t}]] があります`);
    }

    // 図
    if (e.diagram != null) {
      for (const side of ['before', 'after']) {
        for (const m of checkDiagram(e.diagram?.[side])) err(`diagram.${side}: ${m}`);
      }
      if (e.diagram.note != null && !isStr(e.diagram.note)) err('diagram.note は文字列にしてください');
      for (const t of extractTerms(e.diagram.note)) if (!terms.has(t)) err(`用語集にない [[${t}]] があります`);
    }
  }

  // 用語集の related
  glossary.forEach((t) => {
    for (const r of t?.related || []) if (!ids.has(r)) add('error', 'glossary.json', t.term, `related のリンク切れ：${r}`);
    for (const x of extractTerms(t?.def)) if (!terms.has(x)) add('error', 'glossary.json', t.term, `用語集にない [[${x}]] があります`);
  });

  // ---- フローチャート ----
  const flowIds = new Set();
  asArray(input.flows, 'flows.json', add).forEach((f, i) => {
    const where = f?.id || `#${i}`;
    const err = (msg) => add('error', 'flows.json', where, msg);
    if (!isStr(f?.id) || !ID_RE.test(f.id)) err('id は英小文字・数字・ハイフンで書いてください');
    if (flowIds.has(f?.id)) err('flow の id が重複しています');
    flowIds.add(f?.id);
    if (!isStr(f?.title)) err('title がありません');
    const nodes = new Map();
    for (const n of f?.nodes || []) {
      if (!isStr(n?.id)) err('id のないノードがあります');
      else if (nodes.has(n.id)) err(`ノード id が重複しています：${n.id}`);
      else nodes.set(n.id, n);
    }
    if (!nodes.has(f?.start)) err(`start のノードがありません：${f?.start}`);
    for (const n of nodes.values()) {
      const isQ = 'question' in n;
      const isR = 'entryIds' in n;
      if (isQ === isR) {
        err(`ノード ${n.id} は質問ノード（question, choices）か結果ノード（entryIds, note）のどちらかにしてください`);
        continue;
      }
      if (isQ) {
        if (!Array.isArray(n.choices) || n.choices.length < 2) err(`ノード ${n.id} の choices は2件以上にしてください`);
        for (const c of n.choices || []) if (!nodes.has(c?.next)) err(`ノード ${n.id} の next のリンク切れ：${c?.next}`);
      } else {
        if (!isStr(n.note)) err(`結果ノード ${n.id} に note がありません`);
        for (const id of n.entryIds || []) if (!ids.has(id)) err(`結果ノード ${n.id} の entryIds のリンク切れ：${id}`);
        for (const x of extractTerms(n.note)) if (!terms.has(x)) err(`用語集にない [[${x}]] があります`);
      }
    }
    // 深さと到達できないノード
    if (nodes.has(f?.start)) {
      const depth = new Map([[f.start, 1]]);
      const queue = [f.start];
      while (queue.length) {
        const cur = nodes.get(queue.shift());
        for (const c of cur?.choices || []) {
          if (nodes.has(c.next) && !depth.has(c.next)) {
            depth.set(c.next, depth.get(cur.id) + 1);
            queue.push(c.next);
          }
        }
      }
      const max = Math.max(...depth.values());
      if (max > MAX_FLOW_DEPTH) add('warn', 'flows.json', where, `深さが ${max} 段あります（目安は ${MAX_FLOW_DEPTH} 段以内）`);
      for (const id of nodes.keys()) if (!depth.has(id)) add('warn', 'flows.json', where, `start から辿れないノードがあります：${id}`);
    }
  });

  // ---- クイズ ----
  const quizIds = new Set();
  asArray(input.quiz, 'quiz.json', add).forEach((q, i) => {
    const where = q?.id || `#${i}`;
    const err = (msg) => add('error', 'quiz.json', where, msg);
    if (!isStr(q?.id)) err('id がありません');
    else if (quizIds.has(q.id) || ids.has(q.id)) err('id がほかのクイズかエントリと重複しています');
    quizIds.add(q?.id);
    if (!isStr(q?.question)) err('question がありません');
    if (!Array.isArray(q?.choices) || q.choices.length !== 4) err('choices は4件にしてください');
    if (!Number.isInteger(q?.answer) || q.answer < 0 || q.answer > 3) err('answer は 0〜3 の添字にしてください');
    if (!TOOL_IDS.includes(q?.tool)) err(`tool が不正です：${q?.tool}`);
    if (!CAT_IDS.includes(q?.category)) err(`category が固定リストにありません：${q?.category}`);
    if (q?.entryId != null && !ids.has(q.entryId)) err(`entryId のリンク切れ：${q.entryId}`);
  });

  // ---- シーン ----
  asArray(input.scenes, 'scenes.json', add).forEach((s, i) => {
    const where = s?.id || `#${i}`;
    if (!isStr(s?.title)) add('error', 'scenes.json', where, 'title がありません');
    for (const id of s?.entryIds || []) if (!ids.has(id)) add('error', 'scenes.json', where, `entryIds のリンク切れ：${id}`);
  });

  // ---- 解説テキスト ----
  const partIds = (input.meta?.parts || []).map((p) => p.id);
  const dangerIds = new Set(all.filter(({ e }) => e.danger === 'danger').map(({ e }) => e.id));
  const textIds = new Set();
  const texts = (input.texts || []).filter((t) => t.chapter);
  for (const { name, chapter: c } of texts) {
    const cerr = (msg) => add('error', name, c.id, msg);
    if (!isStr(c.id) || !ID_RE.test(c.id)) cerr('id は英小文字・数字・ハイフンで書いてください');
    if (textIds.has(c.id)) cerr('章の id が重複しています');
    textIds.add(c.id);
    if (!partIds.includes(c.part)) cerr(`part が meta.json の parts にありません：${c.part}`);
    if (!Number.isInteger(c.order)) cerr('order は整数にしてください');
    for (const k of ['title', 'summary']) if (!isStr(c[k])) cerr(`${k} がありません`);
    if (!Array.isArray(c.sections) || !c.sections.length) {
      cerr('sections がありません');
      continue;
    }
    for (const s of c.sections) {
      const err = (msg) => add('error', name, s?.id, msg);
      if (!isStr(s?.id) || !s.id.startsWith(`${c.id}-`)) err('節の id は「<章id>-<連番>」にしてください');
      if (textIds.has(s?.id)) err('節の id が重複しています');
      textIds.add(s?.id);
      for (const k of ['title', 'digest']) if (!isStr(s?.[k])) err(`${k} がありません`);
      if (!Array.isArray(s?.points) || !s.points.length || !s.points.every(isStr)) err('points は1件以上の文字列にしてください');
      if (!Array.isArray(s?.entryIds)) err('entryIds は配列にしてください');
      for (const id of s?.entryIds || []) if (!ids.has(id)) err(`entryIds のリンク切れ：${id}`);
      if (!Array.isArray(s?.sources) || !s.sources.length) err('sources（公式ドキュメント）を1件以上書いてください');
      for (const x of s?.sources || []) if (!isStr(x?.title) || !/^https:\/\//.test(x?.url)) err('sources には title と https:// の url を書いてください');
      if (!Array.isArray(s?.blocks) || !s.blocks.length) {
        err('blocks がありません');
        continue;
      }
      s.blocks.forEach((b, i) => {
        for (const m of checkBlock(b, ids, dangerIds)) err(`blocks[${i}]（${b?.type}）：${m}`);
      });
      const strings = [s.digest, ...(s.points || []), ...s.blocks.flatMap(blockTexts)].filter(isStr);
      for (const t of new Set(strings.flatMap(extractTerms))) if (!terms.has(t)) err(`用語集にない [[${t}]] があります`);
      for (const t of strings) if ((t.match(/`/g) || []).length % 2) err(`バッククォートが閉じていません：${t.slice(0, 20)}…`);
    }
    if (c.sections.every((s) => Array.isArray(s?.blocks)) && c.minutes !== readingMinutes(c)) add('warn', name, c.id, `minutes は ${readingMinutes(c)} が目安です：${c.minutes}`);
  }

  // ---- meta ----
  const byTool = {};
  for (const { e } of all) byTool[e.tool] = (byTool[e.tool] || 0) + 1;
  const actual = {
    ...Object.fromEntries(TOOL_IDS.map((t) => [t, byTool[t] || 0])),
    flows: (input.flows || []).length,
    glossary: glossary.length,
    quiz: (input.quiz || []).length,
    scenes: (input.scenes || []).length,
    chapters: texts.length,
    sections: texts.reduce((n, t) => n + (t.chapter.sections?.length || 0), 0),
  };
  const meta = input.meta;
  if (meta) {
    if (!Number.isInteger(meta.schemaVersion)) add('error', 'meta.json', '', 'schemaVersion がありません');
    if (!isStr(meta.dataVersion)) add('error', 'meta.json', '', 'dataVersion がありません');
    for (const [k, v] of Object.entries(actual)) {
      if (meta.counts?.[k] !== v) add('warn', 'meta.json', '', `counts.${k} が実際の件数（${v}）と違います：${meta.counts?.[k]}`);
    }
  }

  // ---- 集計 ----
  const stats = {
    エントリ: all.length,
    ...Object.fromEntries(TOOL_IDS.map((t) => [t, actual[t]])),
    用語: glossary.length,
    フロー: actual.flows,
    クイズ: actual.quiz,
    章: actual.chapters,
    節: actual.sections,
    エラー: issues.filter((x) => x.level === 'error').length,
    警告: issues.filter((x) => x.level === 'warn').length,
  };
  return { issues, stats };
}

function isStr(v) {
  return typeof v === 'string' && v.trim() !== '';
}

function asArray(v, file, add) {
  if (v == null) return [];
  if (!Array.isArray(v)) {
    add('error', file, '', '最上位は配列にしてください');
    return [];
  }
  return v;
}

/**
 * 解説テキストの1ブロックを検査する。
 * @param {any} b
 * @param {Map<string, string>} ids        エントリの id
 * @param {Set<string>} dangerIds          「危険」のエントリの id
 * @returns {string[]} エラーメッセージ
 */
function checkBlock(b, ids, dangerIds) {
  if (!BLOCK_TYPES.includes(b?.type)) return ['type が不正です'];
  const strs = (v) => Array.isArray(v) && v.length > 0 && v.every(isStr);
  const out = [];
  switch (b.type) {
    case 'h':
    case 'p':
      if (!isStr(b.text)) out.push('text がありません');
      break;
    case 'list':
    case 'steps':
      if (!strs(b.items)) out.push('items は1件以上の文字列にしてください');
      break;
    case 'note':
      if (!NOTE_KINDS.includes(b.kind)) out.push(`kind が不正です：${b.kind}`);
      if (!isStr(b.text)) out.push('text がありません');
      break;
    case 'example':
      if (!isStr(b.text) || !isStr(b.answer)) out.push('text と answer を書いてください');
      break;
    case 'table':
      if (!Array.isArray(b.header) || !Array.isArray(b.rows) || !b.rows.length) out.push('header と rows を書いてください');
      else if (b.rows.some((r) => r.length !== b.header.length)) out.push('header と列の数が違う行があります');
      break;
    case 'code':
      if (!isStr(b.code)) out.push('code がありません');
      else if (b.entryId != null && !ids.has(b.entryId)) out.push(`entryId のリンク切れ：${b.entryId}`);
      else if (DANGER_CMD_RE.test(b.code) && !dangerIds.has(b.entryId)) out.push('危険なコマンドには、「危険」の項目の entryId を書いてください（コピー前に確認を出すため）');
      break;
    case 'branch':
      if (!Array.isArray(b.states) || !b.states.length) out.push('states がありません');
      for (const s of b.states || []) {
        if (!isStr(s?.caption)) out.push('states に caption がありません');
        out.push(...checkDiagram(s?.state));
      }
      break;
    case 'figure': {
      const f = b.figure;
      if (!FIGURE_TYPES.includes(f?.type)) out.push(`図の type が不正です：${f?.type}`);
      else if (!Array.isArray({ layers: f.levels, flow: f.steps, seq: f.rows, terminal: f.lines, dir: f.tree }[f.type])) out.push(`図（${f.type}）のデータがありません`);
      else if (f.type === 'flow') {
        const known = new Set(f.steps.map((s) => s.id));
        for (const n of f.steps.flatMap((s) => s.next ?? [])) if (!known.has(n.to)) out.push(`図の next のリンク切れ：${n.to}`);
      }
      if (/\[\[|`/.test(JSON.stringify(f))) out.push('図の中では [[用語]] と `code` は使えません');
      break;
    }
  }
  return out;
}

/**
 * ブランチ図の1状態を検査する。
 * @returns {string[]} エラーメッセージ
 */
export function checkDiagram(d) {
  const out = [];
  if (!d || !Array.isArray(d.commits)) return ['commits がありません'];
  const ids = new Set();
  for (const c of d.commits) {
    if (!isStr(c?.id)) out.push('id のないコミットがあります');
    else if (ids.has(c.id)) out.push(`コミット id が重複しています：${c.id}`);
    else {
      for (const p of c.parents || []) if (!ids.has(p)) out.push(`コミット ${c.id} の親 ${p} が、それより前に定義されていません`);
      ids.add(c.id);
    }
  }
  if (!d.branches || typeof d.branches !== 'object') out.push('branches がありません');
  else for (const [b, c] of Object.entries(d.branches)) if (!ids.has(c)) out.push(`ブランチ ${b} の指すコミットがありません：${c}`);
  if (!isStr(d.head)) out.push('head がありません');
  else if (!(d.branches && d.head in d.branches) && !ids.has(d.head)) out.push(`head がブランチ名にもコミットにもありません：${d.head}`);
  for (const x of d.highlight || []) if (!ids.has(x)) out.push(`highlight のコミットがありません：${x}`);
  return out;
}
