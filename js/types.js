// 型定義だけを置くファイル（実行コードなし）。
// 各モジュールからは import('./types.js').Entry のように参照する。

/** @typedef {'git'|'gh'|'github-web'} Tool */
/** @typedef {'safe'|'caution'|'danger'} Danger */

/**
 * 構文中の <key> に対応する入力欄。
 * quote: true のときは値を " で囲み、値の中の " を \" にする。
 * @typedef {Object} Placeholder
 * @property {string} key
 * @property {string} label
 * @property {string} example
 * @property {boolean} [quote]
 */

/**
 * コマンドビルダーのオプション。
 * 構文中の [options] の位置に、定義順で差し込まれる。
 * flag が "=" で終わる場合は値を空白なしでつなぐ（例：--format=）。
 * @typedef {Object} BuilderOption
 * @property {string} flag
 * @property {string} label
 * @property {string} desc
 * @property {{label: string, example: string, quote?: boolean}} [value]
 * @property {string[]} [conflicts]
 */

/**
 * @typedef {Object} DiagCommit
 * @property {string} id
 * @property {string[]} [parents]
 * @property {string} [label]   表示名（C' など）。省略時は id
 * @property {boolean} [ghost]  どのブランチからも辿れなくなったコミット（薄く描く）
 */

/**
 * @typedef {Object} DiagState
 * @property {DiagCommit[]} commits
 * @property {Object<string, string>} branches  ブランチ名 → コミット id。キー順がレーン順
 * @property {string} head                      ブランチ名、またはコミット id（detached）
 * @property {string[]} [highlight]
 */

/**
 * @typedef {Object} Entry
 * @property {string} id
 * @property {Tool} tool
 * @property {string} category
 * @property {string} title
 * @property {string[]} intents
 * @property {string[]} keywords
 * @property {string} [syntax]          プレースホルダは <key>。改行で複数コマンド
 * @property {Placeholder[]} [placeholders]
 * @property {BuilderOption[]} [options]
 * @property {string} summary
 * @property {string} details           [[用語]] で用語集にリンク
 * @property {string[]} [steps]         github-web 用の手順
 * @property {{cmd: string, desc: string}[]} [examples]
 * @property {Danger} danger
 * @property {string} [dangerNote]
 * @property {string} [undo]
 * @property {string} [alternatives]
 * @property {string} [prereq]
 * @property {string} [since]
 * @property {string} [shellNote]
 * @property {{before: DiagState, after: DiagState, note?: string}} [diagram]  note は図の補足（[[用語]] 可）
 * @property {string[]} [related]
 * @property {string} [docUrl]
 * @property {string[]} [tags]
 */

/**
 * @typedef {Object} Meta
 * @property {number} schemaVersion
 * @property {string} dataVersion
 * @property {string[]} entryFiles   data/ からの相対パス
 * @property {Part[]} parts          解説テキストの部
 * @property {string[]} textFiles    解説テキストの章（data/ からの相対パス）
 * @property {Object<string, number>} counts
 */

/**
 * @typedef {Object} GlossaryTerm
 * @property {string} term
 * @property {string} reading    五十音順の並べ替え用（ひらがな）
 * @property {string[]} [aliases]
 * @property {string} def
 * @property {string[]} [related] 関連エントリの id
 */

/**
 * @typedef {Object} FlowQuestion
 * @property {string} id
 * @property {string} question
 * @property {{label: string, next: string}[]} choices
 */

/**
 * @typedef {Object} FlowResult
 * @property {string} id
 * @property {string[]} entryIds
 * @property {string} note
 */

/**
 * @typedef {Object} Flow
 * @property {string} id
 * @property {string} title
 * @property {string} start
 * @property {(FlowQuestion|FlowResult)[]} nodes
 */

/**
 * @typedef {Object} QuizItem
 * @property {string} id
 * @property {string} question
 * @property {string[]} choices   4件
 * @property {number} answer      正解の添字
 * @property {string} [explain]
 * @property {string} [entryId]
 * @property {Tool} tool
 * @property {string} category
 */

/**
 * @typedef {Object} Part  解説テキストの部
 * @property {string} id
 * @property {string} title
 * @property {number} order
 */

/**
 * 図データ（js/figure.js）。種類ごとの項目は CONTENT.md の「図（figure）」。
 * @typedef {Object} FigureData
 * @property {'layers'|'flow'|'seq'|'terminal'|'dir'} type
 * @property {string} [caption]
 */

/**
 * テキストの本文のブロック。文字列では [[用語]] と `code` が使える（code と図の中を除く）。
 * @typedef {{type: 'h', text: string}
 *   | {type: 'p', text: string}
 *   | {type: 'list'|'steps', items: string[], title?: string}
 *   | {type: 'figure', figure: FigureData}
 *   | {type: 'branch', states: {caption: string, state: DiagState}[], note?: string}
 *   | {type: 'table', header: string[], rows: string[][], title?: string}
 *   | {type: 'code', code: string, lang?: 'shell'|'text', caption?: string, entryId?: string}
 *   | {type: 'note', kind: 'tip'|'pitfall'|'caution', text: string, title?: string}
 *   | {type: 'example', text: string, answer: string, title?: string}} Block
 */

/**
 * @typedef {Object} TextSection
 * @property {string} id          <章id>-<2桁連番>（例：t04-02）
 * @property {string} title       例：4.2 ブランチを作って切り替える
 * @property {string[]} points    この節の要点
 * @property {string} digest      要約表示のまとめ
 * @property {Block[]} blocks
 * @property {string[]} entryIds  関連するエントリ。節のクイズの出題範囲にもなる
 * @property {{title: string, url: string}[]} sources  公式ドキュメント
 */

/**
 * @typedef {Object} TextChapter  data/text/<章id>.json
 * @property {string} id
 * @property {string} part        Part の id
 * @property {number} order
 * @property {string} title
 * @property {string} summary
 * @property {number} minutes     読む時間の目安
 * @property {TextSection[]} sections
 */

/**
 * @typedef {Object} Scene
 * @property {string} id
 * @property {string} title
 * @property {string} [desc]
 * @property {string[]} entryIds
 */

/**
 * @typedef {Object} Snippet
 * @property {string} id         "my-" で始まる
 * @property {string} title
 * @property {string} syntax
 * @property {string} memo
 * @property {string[]} tags
 * @property {number} createdAt
 * @property {number} updatedAt
 */

/**
 * @typedef {Object} Settings
 * @property {'normal'|'large'} fontSize
 * @property {boolean} confirmDanger
 * @property {boolean} analyticsOff
 * @property {'detail'|'summary'} learnMode  テキストの表示の詳しさ
 */

export {};
