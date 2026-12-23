# 辞書データの書き方（CONTENT.md）

Gitまなび帳の辞書データ（`data/`）を追加・修正するときのルールです。型の正式な定義は [js/types.js](js/types.js) にあります。

## 基本ルール

- 説明文はすべてオリジナルで書く。Git 公式マニュアル、Pro Git、GitHub Docs の文章を転載しない（リンクは `docUrl` に書く）。
- 基準は **Git 2.30 以降**、デフォルトブランチ名は **`main`**。
- `switch`／`restore` を優先して載せる。`checkout` の使い方は、対応する項目の details や examples の中で示す。
- 内容に自信が持てない項目は、実際にコマンドを実行して確かめてから公開する。
- データを変更したら `meta.json` の `dataVersion` と `counts` を更新し、`sw.js` の `VERSION` も上げる（上げないと利用者の端末に届かない。手順は README を参照）。
- 変更後は `tools/validate.html` をブラウザで開き、エラーが 0 件であることを確認する。

## ファイル構成

| ファイル | 内容 |
|---|---|
| `data/meta.json` | `schemaVersion`、`dataVersion`、`entryFiles`（読み込むエントリファイルの一覧）、`parts`・`textFiles`（テキストの部と章ファイルの一覧）、`counts` |
| `data/entries/git.json` など | ツール別のエントリ（配列） |
| `data/glossary.json` | 用語集 |
| `data/scenes.json` | 検索タブのシーン別チートシート |
| `data/flows.json` | トラブル脱出フローチャート |
| `data/quiz.json` | 手書きのクイズ問題 |
| `data/text/<章id>-<内容>.json` | 解説テキスト（1章1ファイル） |

新しいツールを追加するときは、`data/entries/<tool>.json` を作り、`meta.json` の `entryFiles` に1行足します（静的サイトではフォルダの中身を一覧できないため）。

## エントリ

```json
{
  "id": "git-commit",
  "tool": "git",
  "category": "basic",
  "title": "ステージした変更を記録したい（コミットする）",
  "intents": ["変更を保存したい", "コミットしたい"],
  "keywords": ["こみっと", "きろく", "commit"],
  "syntax": "git commit -m <message>",
  "placeholders": [{ "key": "message", "label": "コミットメッセージ", "example": "ログイン画面を追加", "quote": true }],
  "summary": "[[ステージ]]にある変更を記録します。",
  "details": "本文。空行で段落、`code` でインラインコード。",
  "examples": [{ "cmd": "git commit -m \"ログイン画面を追加\"", "desc": "説明" }],
  "danger": "safe",
  "related": ["git-add"],
  "docUrl": "https://git-scm.com/docs/git-commit",
  "tags": ["毎日"]
}
```

### フィールドの書き方

| フィールド | 必須 | 書き方 |
|---|---|---|
| `id` | ○ | 英小文字・数字・ハイフン。全ファイルで一意。`<tool>-<内容>` の形にする |
| `tool` | ○ | `git`／`gh`／`github-web`。ファイル名と一致させる |
| `category` | ○ | 下の「カテゴリ」から1つ |
| `title` | ○ | 代表的な「やりたいこと」を「〜したい」の文で |
| `intents` | ○ | title の言い換えを 1〜5 件。検索で2番目に重く扱われる |
| `keywords` | ○ | 読み（ひらがな）、別表記、英語。**漢字の読みは自動変換しないので、ここで補う**（例：「取り消し」に対して `とりけし`） |
| `syntax` | git/gh で○ | プレースホルダは `<key>`（英小文字・数字・`_`・`-`）。改行で複数コマンドにできる。ビルダーのオプションを差し込む位置に `[options]` と書く |
| `placeholders` | syntax に `<key>` があれば○ | `{ key, label, example, quote }`。`quote: true` なら値を `"` で囲み、値の中の `"` を `\"` にする |
| `options` | 任意 | `{ flag, label, desc, value?: {label, example, quote?}, conflicts?: [flag] }`。完成形では定義順に並ぶ。flag が `=` で終わると値を空白なしでつなぐ（`--format=%h`）。conflicts は片方に書けば双方向に効く |
| `summary` | ○ | 1〜2文 |
| `details` | ○ | 本文。`[[用語]]` または `[[用語\|表示名]]` で用語集にリンク |
| `steps` | github-web で○ | 画面操作の手順（文字列の配列） |
| `examples` | 任意 | `{ cmd, desc }` |
| `danger` | ○ | `safe`／`caution`／`danger` |
| `dangerNote` | safe 以外で○ | 危険な理由 |
| `undo` | danger で○ | 元に戻す方法。戻せない場合は「戻せない」と明記する |
| `alternatives` | 任意 | 代替手段 |
| `prereq` | 任意 | 前提（例：gh のインストールと `gh auth login` が必要） |
| `since` | 任意 | 必要な Git のバージョン番号だけ（例：`2.23`） |
| `shellNote` | 任意 | Windows（PowerShell）と mac/Linux の書き方の違い |
| `diagram` | 任意 | ブランチ図（下記） |
| `related` | 任意 | 関連エントリの id |
| `docUrl` | 任意 | 公式ドキュメントの URL（https） |
| `tags` | 任意 | 絞り込み・検索用のタグ |

### カテゴリ

`setup` 初期設定／`basic` 基本操作／`branch` ブランチ／`integrate` マージ・リベース／`history` 履歴の確認／`undo` 取り消し／`remote` リモート／`stash` stash／`tag` タグ／`config` 設定／`pr` PR／`issue` Issue／`repo` リポジトリ管理／`release` リリース／`other` その他

一覧は [js/config.js](js/config.js) の `CATEGORIES` で管理しています。

### 危険度の目安

- `safe`：取り消しが簡単、または何も変更しない
- `caution`：コンフリクトや履歴の書き換えが起こりうる。手順を知っていれば戻せる
- `danger`：未コミットの変更が消えるなど、Git でも取り戻せないものがある

### 検索の優先順位（参考）

コマンド名・構文の前方一致 ＞ intents ＞ title ＞ keywords ＞ tags ＞ summary。検索語はすべて「NFKC → 小文字化 → カタカナをひらがなへ」と正規化してから比べます。

## 用語集

```json
{ "term": "ステージ", "reading": "すてーじ", "aliases": ["ステージング", "インデックス"], "def": "定義文。[[コミット]] のように他の用語にもリンクできる", "related": ["git-add"] }
```

- `reading` はひらがな（五十音順の並べ替えに使う）。
- 本文の `[[…]]` は term か aliases のどれかと一致させる。一致しないと検証ページでエラーになる。

## ブランチ図（diagram）

before と after をそれぞれ次の形式で書きます。SVG は手描きせず、レンダラーが描きます。

```json
"diagram": {
  "before": {
    "commits": [{ "id": "A" }, { "id": "B", "parents": ["A"] }, { "id": "C", "parents": ["B"] }],
    "branches": { "main": "C" },
    "head": "main"
  },
  "after": {
    "commits": [{ "id": "A" }, { "id": "B", "parents": ["A"] }, { "id": "C", "parents": ["B"], "ghost": true }],
    "branches": { "main": "B" },
    "head": "main",
    "highlight": ["B"]
  },
  "note": "図の補足。[[用語]] も使えます"
}
```

- commits は親が先に来る順に並べる（親より前に子を書かない）。
- branches のキーの順番がレーン（段）の順番になる。main を先頭に書く。
- head はブランチ名、またはコミット id（detached HEAD の場合）。
- `note`（任意）は図の下に表示する補足。コミットの形では違いが出ない操作（`reset` の `--soft`／`--mixed`／`--hard` など）は、ここで違いを説明する。
- `highlight` は強調するコミット。`ghost: true` はどのブランチからも辿れなくなったコミット（薄く表示）。`label` で表示名を変えられる（リベース後の `C'` など）。

## フローチャート（flows.json）

```json
{
  "id": "undo-commit",
  "title": "コミットを取り消したい",
  "start": "q1",
  "nodes": [
    { "id": "q1", "question": "そのコミットはもう push しましたか？", "choices": [
      { "label": "まだ", "next": "r-local" },
      { "label": "push した", "next": "r-pushed" }
    ]},
    { "id": "r-local", "entryIds": ["git-reset-soft"], "note": "手元だけなら履歴から外せます。" },
    { "id": "r-pushed", "entryIds": ["git-revert"], "note": "共有済みなら打ち消しコミットを作ります。" }
  ]
}
```

- 質問ノードは `question` と `choices`、結果ノードは `entryIds` と `note` を持つ。
- 深さは 5 段以内を目安にする（超えると検証ページで警告）。
- 結果ノードの `note` は、JSON の `\n` で改行して手順を番号付きで書ける（例：`"1. …\n2. …"`）。

## クイズ（quiz.json）

```json
{
  "id": "quiz-fetch",
  "question": "手元のブランチを変えずに、リモートの最新状態だけを取得するコマンドは？",
  "choices": ["`git pull`", "`git fetch`", "`git push`", "`git clone`"],
  "answer": 1,
  "explain": "解説",
  "entryId": "git-fetch",
  "tool": "git",
  "category": "remote"
}
```

- `choices` は4件、`answer` は正解の添字（0〜3）。表示時に選択肢は並べ替えられる。
- クイズには、手書き問題と、すべてのエントリから自動で作る問題が出題される。コマンド（`syntax`）のあるエントリは「やりたいこと ⇔ コマンド」、GitHub 画面の項目のようにコマンドのないエントリは「summary → やりたいこと（title）」の形で出題される。

## シーン（scenes.json）

```json
{ "id": "daily", "title": "毎日の作業", "desc": "説明", "entryIds": ["git-status", "git-add"] }
```

## 解説テキスト（data/text/）

「学ぶ」タブの「テキスト」に表示する読み物です。1章を1ファイルにし、`meta.json` の `textFiles` に書きます。部（第1部・第2部）は `meta.json` の `parts` で決めます。章や部を足すときに、コードの変更は要りません。

```json
{
  "id": "t04", "part": "g", "order": 4,
  "title": "第4章 ブランチで作業を分ける",
  "summary": "この章で学ぶこと（2〜3文）",
  "minutes": 6,
  "sections": [
    {
      "id": "t04-01",
      "title": "4.1 ブランチとは",
      "points": ["要点1", "要点2"],
      "digest": "要約表示のまとめ（2〜3文）",
      "blocks": [{ "type": "p", "text": "本文。[[ブランチ]] や `git switch` が使える" }],
      "entryIds": ["git-switch-create"],
      "sources": [{ "title": "git branch（英語）", "url": "https://git-scm.com/docs/git-branch" }]
    }
  ]
}
```

- 節の `id` は `<章id>-<2桁連番>`。読了記録のキーになるので、公開したあとは変えない。
- `minutes` は読む時間の目安。1分 500 字で計算し、違っていると検証で目安の値が表示される。
- `entryIds` は節に出てくる項目。節の末尾に一覧で表示され、**「この節のクイズ」の出題範囲**にもなる（その項目の自動問題と、`entryId` が一致する手書き問題）。項目の詳細画面には、逆向きに「テキストで学ぶ」のリンクが出る。
- 要約表示では、`digest`・`points` と、本文のうち小見出し・注意書き・図・表・コードだけを表示する。`digest` に本文にない事実を足さない。
- 1節は 500〜900 字を目安に、「何のためか → 図や例 → 使い方 → つまずきやすい点」の順で書く。

### ブロック（`blocks[].type`）

| type | 項目 | 用途 |
|---|---|---|
| `h` | `text` | 小見出し（3つ以上あると、節の上部に見出しの一覧が付く） |
| `p` | `text` | 段落 |
| `list`／`steps` | `items`、`title?` | 箇条書き／番号付きの手順 |
| `table` | `header`、`rows`、`title?` | 表。スマホで読めるよう3列まで |
| `code` | `code`、`caption?`、`lang?`（`shell`／`text`）、`entryId?` | コピーできるコマンドや設定例 |
| `note` | `kind`（`tip`／`pitfall`／`caution`）、`text`、`title?` | コツ／つまずきやすい点／注意 |
| `example` | `text`、`answer` | 考えてみよう（答えは折りたたみ） |
| `branch` | `states`（`{ caption, state }` の配列）、`note?` | ブランチ図。`state` は上の「ブランチ図」の before／after と同じ形式 |
| `figure` | `figure` | 図（下記） |

- `git reset --hard`・`git clean -f`・`git restore`・`git push --force-with-lease` のような危険なコマンドを `code` に書くときは、対応する「危険」の項目の id を `entryId` に書く。コピーの前に確認のダイアログが出る。書き忘れは検証でエラーになる。

### 図（`figure`）

`figure` のデータから `js/figure.js` が SVG を作ります。どの図にも `caption`（図の下の説明）を付けられます。図の中では `[[用語]]` と `` `code` `` は使えません。スマホの幅に収まるよう、箱の文字は全角12字、ターミナルの1行は半角45字くらいまでにします。

| type | データ | 用途 |
|---|---|---|
| `flow` | `steps: [{ id, label, kind?, col?, row?, next?: [{ to, label? }] }]`。`kind` は `decision`（ひし形）／`terminal`（角丸）。`next` を省くと次の要素へつなぐ | 流れ図 |
| `terminal` | `title?`、`lines: [{ kind, text }]`。`kind` は `prompt`（先頭に `$` が付く）／`out`／`dim`／`hl`／`ok`／`ng` | ターミナルの表示例 |
| `dir` | `tree: [{ name, note?, hl?, children? }]`。フォルダは名前の末尾を `/` にする | フォルダ構成 |
| `layers` | `levels: [{ label, note?, hl? }]`、`arrow?: [上, 下]` | 優先順位・階層 |
| `seq` | `rows: [{ title?, cells: [{ text, kind?, note? }] }]`。`kind` は `hl`／`dim`／`empty` | 並び |

## 検証

- ブラウザ：ローカルサーバーを立てて `tools/validate.html` を開く（アプリ画面からはリンクしていません）。
- Node.js（任意）：`node tools/validate-cli.mjs`。

検証ページでは、スキーマ違反、id の重複、`related`／`entryIds`／`next` のリンク切れ、用語集にない `[[用語]]`、テキストのブロックや図の形式をチェックします。
