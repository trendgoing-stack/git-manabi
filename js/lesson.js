// 解説テキストの並びと絞り込み（DOM に依存しない）。
// 章は meta.json の textFiles から読み、部（第1部・第2部…）の一覧も meta.json の parts から作る。

/** @typedef {import('./types.js').TextChapter} Chapter */
/** @typedef {import('./types.js').TextSection} Section */

/**
 * 章を、部の順 → 章の order 順に並べる。
 * @param {Chapter[]} chapters
 * @param {import('./types.js').Part[]} parts
 * @returns {Chapter[]}
 */
export function sortChapters(chapters, parts) {
  const order = new Map(parts.map((p) => [p.id, p.order]));
  return [...chapters].sort((a, b) => (order.get(a.part) ?? 99) - (order.get(b.part) ?? 99) || a.order - b.order);
}

/**
 * すべての節を読む順に一列に並べる。
 * @param {Chapter[]} chapters  sortChapters 済み
 * @returns {{chapter: Chapter, section: Section}[]}
 */
export function flatSections(chapters) {
  return chapters.flatMap((chapter) => chapter.sections.map((section) => ({ chapter, section })));
}

/**
 * 読了数を数える。
 * @param {Chapter[]} chapters
 * @param {Object<string, number>} read  節 id → 読了日時
 */
export function progress(chapters, read) {
  const list = flatSections(chapters);
  return { done: list.filter((x) => read[x.section.id]).length, total: list.length };
}

/** 要約表示で残すブロック：小見出し、注意書き、図、表、コード */
const SUMMARY_TYPES = new Set(['h', 'note', 'figure', 'branch', 'table', 'code']);

/**
 * 要約表示のブロック。中身が続かない小見出しは落とす。
 * @param {import('./types.js').Block[]} blocks
 */
export function summaryBlocks(blocks) {
  const kept = blocks.filter((b) => SUMMARY_TYPES.has(b.type));
  return kept.filter((b, i) => b.type !== 'h' || (kept[i + 1] && kept[i + 1].type !== 'h'));
}

/** ブロックに含まれる、[[用語]] を書ける文字列（検証と読む時間の計算に使う） */
export function blockTexts(b) {
  switch (b?.type) {
    case 'h':
    case 'p':
    case 'note':
      return [b.title, b.text];
    case 'list':
    case 'steps':
      return [b.title, ...(b.items ?? [])];
    case 'table':
      return [b.title, ...(b.header ?? []), ...(b.rows ?? []).flat()];
    case 'example':
      return [b.title, b.text, b.answer];
    case 'branch':
      return [b.note];
    default:
      return [];
  }
}

/** 読む時間の目安（分）。1分あたり 500 字 */
export function readingMinutes(chapter) {
  const chars = chapter.sections
    .flatMap((s) => s.blocks)
    .flatMap((b) => [...blockTexts(b), b.code])
    .reduce((n, t) => n + (t?.length ?? 0), 0);
  return Math.max(1, Math.ceil(chars / 500));
}
