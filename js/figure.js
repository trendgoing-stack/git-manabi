// 解説テキストの図。図データ（JSON）から SVG を作る。書き方は CONTENT.md の「図（figure）」。
// 色はクラス経由で CSS 変数を使い、ライト／ダークに追従する。文字は textContent で入れる。
// ブランチの動きを表す図は js/diagram.js が担当する。

import { h } from './ui/dom.js';

const NS = 'http://www.w3.org/2000/svg';
const FONT = 13;
const PAD = 16;
let seq = 0;

function s(tag, attrs, text) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs ?? {})) if (v != null) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

/** 文字列のおおよその表示幅（全角1em、半角0.6em） */
export function textWidth(str, size = FONT) {
  let w = 0;
  for (const ch of String(str)) w += /[ -~｡-ﾟ]/.test(ch) ? 0.6 : 1;
  return w * size;
}

/** 描画先。要素を溜めながら外接矩形を広げ、最後に viewBox を決める */
class Canvas {
  constructor() {
    this.layers = { back: [], mid: [], front: [] };
    this.box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    this.marker = `fig-arrow-${++seq}`;
  }
  extend(x0, y0, x1, y1) {
    const b = this.box;
    b.x0 = Math.min(b.x0, x0);
    b.y0 = Math.min(b.y0, y0);
    b.x1 = Math.max(b.x1, x1);
    b.y1 = Math.max(b.y1, y1);
  }
  add(el, layer = 'mid') {
    this.layers[layer].push(el);
    return el;
  }
  /** 文字（背景付きにすると線の上でも読める） */
  text(x, y, str, { anchor = 'middle', bg = false, cls = 'fig-text', size = FONT, layer = 'front' } = {}) {
    const w = textWidth(str, size);
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    if (bg) this.add(s('rect', { x: x0 - 3, y: y - size / 2 - 3, width: w + 6, height: size + 6, rx: 3, class: 'fig-label-bg' }), layer);
    this.add(s('text', { x, y, 'text-anchor': anchor, 'dominant-baseline': 'central', class: cls, 'font-size': size }, str), layer);
    this.extend(x0 - 4, y - size / 2 - 4, x0 + w + 4, y + size / 2 + 4);
  }
  line(x1, y1, x2, y2, { arrow = false, dashed = false, cls = 'fig-line', layer = 'back' } = {}) {
    this.add(s('line', { x1, y1, x2, y2, class: cls + (dashed ? ' fig-dashed' : ''), 'marker-end': arrow ? `url(#${this.marker})` : null }), layer);
    this.extend(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));
  }
  path(d, bbox, { arrow = false, dashed = false, cls = 'fig-line', layer = 'back' } = {}) {
    this.add(s('path', { d, class: cls + (dashed ? ' fig-dashed' : ''), 'marker-end': arrow ? `url(#${this.marker})` : null }), layer);
    this.extend(...bbox);
  }
  toSvg(label) {
    const b = this.box;
    const x = b.x0 - PAD;
    const y = b.y0 - PAD;
    const w = Math.ceil(b.x1 - b.x0 + PAD * 2);
    const hgt = Math.ceil(b.y1 - b.y0 + PAD * 2);
    // 画面幅に収まらない図は82%まで縮め、それでも入らなければ横スクロールにする
    const svg = s('svg', {
      viewBox: `${x} ${y} ${w} ${hgt}`,
      class: 'figure-svg',
      role: 'img',
      'aria-label': label,
      style: `width:100%;max-width:${w}px;min-width:${Math.round(w * 0.82)}px`,
    });
    const defs = s('defs');
    const m = s('marker', { id: this.marker, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse' });
    m.append(s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'fig-arrowhead' }));
    defs.append(m);
    svg.append(defs, ...this.layers.back, ...this.layers.mid, ...this.layers.front);
    return svg;
  }
}

// ---- 幾何 ----

/** 中心 (cx,cy)、幅 w・高さ h の矩形の境界上で、(tx,ty) の方向にある点 */
function clipRect(cx, cy, w, hh, tx, ty) {
  const dx = tx - cx;
  const dy = ty - cy;
  if (!dx && !dy) return [cx, cy];
  const t = Math.min(dx ? w / 2 / Math.abs(dx) : Infinity, dy ? hh / 2 / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}

/** 線分 (x1,y1)-(x2,y2) が、中心 (cx,cy)・幅 w・高さ h の矩形と交わるか */
function segmentHitsRect(x1, y1, x2, y2, cx, cy, w, hh) {
  const [l, r, t, b] = [cx - w / 2, cx + w / 2, cy - hh / 2, cy + hh / 2];
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - l], [dx, r - x1], [-dy, y1 - t], [dy, b - y1]]) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const u = q / p;
      if (p < 0) t0 = Math.max(t0, u);
      else t1 = Math.min(t1, u);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/**
 * 2点間を結ぶ。a・b の形は {x, y, w, hh, clip(tx,ty)}。
 * 途中の要素（others）を横切る場合は、弧にして避ける。往復の矢印は少しずらす。
 */
function connect(c, a, b, { arrow = true, dashed = false, offset = 0, label = null, others = [] } = {}) {
  let [x1, y1] = a.clip(b.x, b.y);
  let [x2, y2] = b.clip(a.x, a.y);
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const blocked = (x1, y1, x2, y2) => others.some((o) => o !== a && o !== b && segmentHitsRect(x1, y1, x2, y2, o.x, o.y, o.w + 8, o.hh + 8));
  const labelBox = (lx, ly) => {
    const lw = textWidth(label, 12) + 6;
    const away = Math.abs(nx) * (lw / 2 + 3) + Math.abs(ny) * 9 + 3;
    return [lx + nx * away, ly + ny * away, lw, 18];
  };
  const labelHits = (lx, ly) => {
    const [bx, by, bw, bh] = labelBox(lx, ly);
    return others.some((o) => Math.abs(bx - o.x) < (o.w + bw) / 2 && Math.abs(by - o.y) < (o.hh + bh) / 2);
  };
  const ctrl = (off) => [(a.x + b.x) / 2 + nx * off * 2, (a.y + b.y) / 2 + ny * off * 2];
  if (!offset && blocked(x1, y1, x2, y2)) {
    offset = Math.max(40, len * 0.22);
    // 弧が途中の要素にかからず、ラベルも要素に重ならなくなるまで外へ膨らませる
    for (let k = 0; k < 10; k++, offset += 24) {
      const [px, py] = ctrl(offset);
      [x1, y1] = a.clip(px, py);
      [x2, y2] = b.clip(px, py);
      const q = (t) => [(1 - t) ** 2 * x1 + 2 * (1 - t) * t * px + t * t * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * py + t * t * y2];
      let hit = false;
      for (let t = 0; t < 0.99 && !hit; t += 0.05) {
        const [sx, sy] = q(t);
        const [ex, ey] = q(t + 0.05);
        hit = blocked(sx, sy, ex, ey);
      }
      if (!hit && label) hit = labelHits(...q(0.5));
      if (!hit) break;
    }
  }
  let mx = (x1 + x2) / 2;
  let my = (y1 + y2) / 2;
  if (offset) {
    const [cx, cy] = ctrl(offset);
    c.path(`M${x1},${y1} Q${cx},${cy} ${x2},${y2}`, [Math.min(x1, x2, cx), Math.min(y1, y2, cy), Math.max(x1, x2, cx), Math.max(y1, y2, cy)], { arrow, dashed });
    mx = (x1 + 2 * cx + x2) / 4;
    my = (y1 + 2 * cy + y2) / 4;
  } else {
    c.line(x1, y1, x2, y2, { arrow, dashed });
  }
  if (label) {
    // ラベルの箱が線に触れない距離だけ、線の法線方向に離す
    const side = offset >= 0 ? 1 : -1;
    const size = 12;
    const away = Math.abs(nx) * (textWidth(label, size) / 2 + 3) + Math.abs(ny) * (size / 2 + 3) + 3;
    c.text(mx + nx * away * side, my + ny * away * side, label, { bg: true, size });
  }
}

// ---- 図の種類ごと ----

/** layers：積み重ねた階層。levels[0] が最上段。{label, note?, hl?}。arrow: [上端の説明, 下端の説明] で縦矢印を付ける */
function drawLayers(c, fig) {
  const rowH = 40;
  const step = rowH + 4;
  const W = Math.max(200, Math.max(...fig.levels.map((l) => textWidth(l.label))) + 36);
  fig.levels.forEach((l, i) => {
    const y = i * step;
    c.add(s('rect', { x: 0, y, width: W, height: rowH, rx: 6, class: l.hl ? 'fig-bar-actual' : 'fig-bar' }));
    c.text(W / 2, y + rowH / 2, l.label, { cls: l.hl ? 'fig-on-accent fig-bold' : 'fig-text fig-bold' });
    if (l.note) c.text(W + 12, y + rowH / 2, l.note, { anchor: 'start', size: 12, cls: 'fig-text-muted' });
  });
  c.extend(0, 0, W, fig.levels.length * step);
  if (fig.arrow) {
    const x = -24;
    c.line(x, 6, x, fig.levels.length * step - 10, { arrow: true });
    if (fig.arrow[0]) c.text(x, -8, fig.arrow[0], { size: 11, cls: 'fig-text-muted' });
    if (fig.arrow[1]) c.text(x, fig.levels.length * step + 2, fig.arrow[1], { size: 11, cls: 'fig-text-muted' });
  }
}

/**
 * flow：流れ図。steps[]: {id, label, kind?: process|decision|terminal, col?, row?, next?: [{to, label?}]}
 * col・row は省略すると「同じ列で並び順に下へ」。next を省略すると次の要素へつなぐ（terminal は終端）。
 */
function drawFlow(c, fig) {
  // 列の間隔は、いちばん幅の広い箱に合わせて詰める（スマホの画面に収まりやすくする）
  const widest = Math.max(...fig.steps.map((st) => (st.kind === 'decision' ? Math.max(110, textWidth(st.label) + 62) : Math.max(90, textWidth(st.label) + 28))));
  const COL_W = Math.min(200, Math.max(130, widest + 20));
  const ROW_H = 76;
  const nodes = new Map();
  let autoRow = 0;
  for (const st of fig.steps) {
    const row = st.row ?? autoRow;
    autoRow = row + 1;
    const decision = st.kind === 'decision';
    const tw = textWidth(st.label) + 28;
    const w = decision ? Math.max(110, tw + 34) : Math.max(90, tw);
    const hh = decision ? 54 : 38;
    const x = (st.col ?? 0) * COL_W;
    const y = row * ROW_H;
    // ひし形は輪郭（|dx|/(w/2) + |dy|/(hh/2) = 1）まで線を引く。矩形で切ると線が宙に浮く
    const clipDiamond = (tx, ty) => {
      const dx = tx - x;
      const dy = ty - y;
      const k = Math.abs(dx) / (w / 2) + Math.abs(dy) / (hh / 2) || 1;
      return [x + dx / k, y + dy / k];
    };
    nodes.set(st.id, { x, y, w, hh, decision, clip: decision ? clipDiamond : (tx, ty) => clipRect(x, y, w, hh, tx, ty) });
    if (decision) c.add(s('polygon', { points: `${x},${y - hh / 2} ${x + w / 2},${y} ${x},${y + hh / 2} ${x - w / 2},${y}`, class: 'fig-node' }));
    else c.add(s('rect', { x: x - w / 2, y: y - hh / 2, width: w, height: hh, rx: st.kind === 'terminal' ? 19 : 4, class: 'fig-node' }));
    c.text(x, y, st.label);
    c.extend(x - w / 2, y - hh / 2, x + w / 2, y + hh / 2);
  }
  const edges = [];
  fig.steps.forEach((st, i) => {
    const nexts = st.next ?? ((st.kind !== 'terminal' || i === 0) && i < fig.steps.length - 1 ? [{ to: fig.steps[i + 1].id }] : []);
    for (const n of nexts) edges.push({ from: st.id, to: n.to, label: n.label ?? null });
  });
  // 往復する2本は同じ直線に重ならないよう、少しずらす
  const pairs = new Set(edges.map((e) => `${e.from}>${e.to}`));
  for (const e of edges) {
    const a = nodes.get(e.from);
    const b = nodes.get(e.to);
    if (a && a === b) {
      // 自分自身へ戻る線：左側に張り出す輪にする（ひし形は辺の中ほど、矩形は左辺から出入りする）
      const ex = a.x - (a.decision ? a.w / 4 : a.w / 2);
      const ey = a.hh / 4;
      c.path(`M${ex},${a.y + ey} C${ex - 62},${a.y + ey + 22} ${ex - 62},${a.y - ey - 22} ${ex},${a.y - ey}`, [ex - 48, a.y - ey - 12, ex, a.y + ey + 12], { arrow: true });
      if (e.label) c.text(ex - 46, a.y, e.label, { bg: true, size: 12 });
      continue;
    }
    if (a && b) connect(c, a, b, { label: e.label, offset: pairs.has(`${e.to}>${e.from}`) ? 9 : 0, others: [...nodes.values()] });
  }
}

/** seq：箱の並び。rows[]: {title?, cells:[{text, kind?: hl|dim|empty, note?}]}。配列・スタック・キュー・パケットの構造など */
function drawSeq(c, fig) {
  const cellH = 34;
  const titleW = Math.max(0, ...fig.rows.map((r) => (r.title ? textWidth(r.title) + 14 : 0)));
  let y = 0;
  for (const r of fig.rows) {
    const hasNote = r.cells.some((x) => x.note);
    if (r.title) c.text(titleW - 10, y + cellH / 2, r.title, { anchor: 'end' });
    let x = titleW;
    for (const cell of r.cells) {
      const w = Math.max(fig.cellW ?? 44, textWidth(cell.text ?? '') + 16);
      const cls = cell.kind === 'hl' ? 'fig-bar-actual' : cell.kind === 'dim' ? 'fig-cell-dim' : 'fig-node';
      c.add(s('rect', { x, y, width: w, height: cellH, class: cls + (cell.kind === 'empty' ? ' fig-dashed' : '') }));
      if (cell.text) c.text(x + w / 2, y + cellH / 2, cell.text, { cls: cell.kind === 'hl' ? 'fig-on-accent fig-bold' : 'fig-text' });
      if (cell.note) c.text(x + w / 2, y + cellH + 12, cell.note, { size: 11, cls: 'fig-text-muted' });
      x += w;
    }
    c.extend(0, y, x, y + cellH + (hasNote ? 24 : 0));
    y += cellH + (hasNote ? 24 : 0) + 18;
  }
}

/** terminal：ターミナルの表示例。title?, lines[]: {kind?: prompt|out|dim|hl|ok|ng, text}。prompt は「$ 」を付けて強調する */
function drawTerminal(c, fig) {
  const size = 12;
  const lh = 19;
  const top = fig.title ? 28 : 10;
  const texts = fig.lines.map((l) => (l.kind === 'prompt' ? '$ ' : '') + l.text);
  const W = Math.max(fig.width ?? 300, ...texts.map((t) => textWidth(t, size) + 24));
  const H = top + fig.lines.length * lh + 10;
  c.add(s('rect', { x: 0, y: 0, width: W, height: H, rx: 8, class: 'fig-term' }), 'back');
  if (fig.title) {
    [0, 1, 2].forEach((i) => c.add(s('circle', { cx: 14 + i * 14, cy: 14, r: 4, class: 'fig-term-dot' }), 'mid'));
    c.text(W / 2, 14, fig.title, { size: 11, cls: 'fig-term-muted' });
  }
  fig.lines.forEach((l, i) => {
    const y = top + i * lh + lh / 2;
    const cls = { prompt: 'fig-term-prompt', dim: 'fig-term-muted', hl: 'fig-term-hl', ok: 'fig-term-ok', ng: 'fig-term-ng' }[l.kind] ?? 'fig-term-text';
    if (l.kind === 'hl') c.add(s('rect', { x: 6, y: y - lh / 2 + 1, width: W - 12, height: lh - 2, rx: 3, class: 'fig-term-hlbg' }), 'mid');
    c.add(s('text', { x: 12, y, 'dominant-baseline': 'central', class: 'fig-mono ' + cls, 'font-size': size, 'xml:space': 'preserve' }, texts[i]), 'front');
  });
  c.extend(0, 0, W, H);
}

/** dir：フォルダ構成。tree[]: {name, note?, hl?, children?}。フォルダは name の末尾を「/」にする */
function drawDir(c, fig) {
  const lh = 24;
  const ind = 20;
  const rows = [];
  const walk = (nodes, depth) => {
    for (const n of nodes) {
      rows.push({ n, depth });
      if (n.children?.length) walk(n.children, depth + 1);
    }
  };
  walk(fig.tree, 0);
  const nameW = Math.max(...rows.map((r) => r.depth * ind + 18 + textWidth(r.n.name, 12.5)));
  const noteX = nameW + 18;
  // 枝：親の縦線と、各行への横線
  const parentY = [];
  rows.forEach((r, i) => {
    const y = i * lh + lh / 2;
    const x = r.depth * ind;
    if (r.depth > 0) {
      const py = parentY[r.depth - 1];
      c.line(x - ind + 6, py + 8, x - ind + 6, y, { cls: 'fig-grid' });
      c.line(x - ind + 6, y, x - 2, y, { cls: 'fig-grid' });
    }
    parentY[r.depth] = y;
    if (r.n.hl) c.add(s('rect', { x: x - 2, y: y - lh / 2 + 2, width: textWidth(r.n.name, 12.5) + 22, height: lh - 4, rx: 4, class: 'fig-bar' }), 'mid');
    const folder = r.n.name.endsWith('/');
    c.add(s('rect', { x: x + 2, y: y - 5, width: 10, height: folder ? 9 : 11, rx: folder ? 1 : 2, class: folder ? 'fig-dir-folder' : 'fig-node' }), 'mid');
    c.text(x + 18, y, r.n.name, { anchor: 'start', size: 12.5, cls: 'fig-mono fig-text' + (folder ? ' fig-bold' : '') });
    if (r.n.note) c.text(noteX, y, r.n.note, { anchor: 'start', size: 11.5, cls: 'fig-text-muted' });
  });
  c.extend(0, 0, nameW, rows.length * lh);
}

const DRAW = { layers: drawLayers, flow: drawFlow, seq: drawSeq, terminal: drawTerminal, dir: drawDir };
const NAMES = { layers: '階層図', flow: '流れ図', seq: '並びの図', terminal: 'ターミナルの表示例', dir: 'フォルダ構成' };
/** 使える図の種類（検証でも使う） */
export const FIGURE_TYPES = Object.keys(DRAW);

/** 図の中の文字を並べた説明（スクリーンリーダー用） */
function describe(fig) {
  const texts = {
    layers: () => fig.levels.map((l) => (l.note ? `${l.label}（${l.note}）` : l.label)),
    flow: () => fig.steps.map((st) => st.label),
    seq: () => fig.rows.flatMap((r) => [r.title, ...r.cells.map((c) => c.text)]),
    terminal: () => fig.lines.map((l) => l.text),
    dir: () => {
      const walk = (nodes) => nodes.flatMap((n) => [n.note ? `${n.name}（${n.note}）` : n.name, ...walk(n.children ?? [])]);
      return walk(fig.tree);
    },
  }[fig.type]();
  return `${NAMES[fig.type]}：${texts.filter(Boolean).join('、')}`;
}

/**
 * @param {import('./types.js').FigureData} fig
 * @returns {HTMLElement}
 */
export function renderFigure(fig) {
  const draw = DRAW[fig?.type];
  try {
    const c = new Canvas();
    draw(c, fig);
    return h('figure', { class: 'fig' }, h('div', { class: 'fig-scroll' }, c.toSvg(describe(fig))), fig.caption ? h('figcaption', null, fig.caption) : null);
  } catch {
    return h('p', { class: 'sub' }, '図を表示できませんでした。');
  }
}
