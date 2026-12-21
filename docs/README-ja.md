# Zen Search

[English README](../README.md)

[![Version](https://img.shields.io/github/v/release/tomo-local/zen-search)](https://github.com/tomo-local/zen-search/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-green)](../LICENSE)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-インストール-blue?logo=googlechrome)](https://chromewebstore.google.com/detail/zen-search/cglbkdhmcchklmmhcoekgfmalocmaabl)

> **ブラウザの何でも、即座に見つかる。`Cmd+T` / `Ctrl+T` を押すだけ。**

![Zen Search デモ](assets/demo.gif)

---

## なぜ Zen Search？

30個のタブを開き、数百のページをブックマークし、何ヶ月分もの閲覧履歴が溜まる。何かを探すとき、タブをスクロールしたり、ブックマークを掘り返したり、URLを記憶から打ち込んだりしていませんか？

Zen Search は、そのすべてをキーボード操作ひとつのポップアップにまとめます。ショートカット1回、検索ボックス1つで、タブ・ブックマーク・履歴・Web候補が関連度順に並び、ミリ秒単位で表示されます。

**マウス不要。余分なクリックも不要。ただ、検索するだけ。**

---

## 機能

- **統合検索** — タブ、ブックマーク、履歴、ブラウザ候補を1つのポップアップで並列検索
- **一致した部分を太字に** — タブ・ブックマーク・履歴・最近閉じたタブ・ウィンドウ・Chrome のページの結果で、題名とドメインのうち検索語と一致した部分を太字にする(大文字小文字は区別せず、語ごとに探す)。`site:github.com react` なら `react` だけを太字にする
- **キーボードファースト** — `Cmd+T` / `Ctrl+T` で開き、矢印キーでナビゲート、`Enter` で開く。キーボードから手を離さない
- **開き方を選べる** — `Cmd+Enter` / `Ctrl+Enter`（または `Cmd`/`Ctrl`+クリック、中クリック）で裏の新しいタブに開き、ポップアップは閉じない。`Shift+Enter` で新しいウィンドウ、`Alt+Enter` で今のタブに開く。タブの結果は常にそのタブへ切り替える
- **結果からタブを閉じる** — 選択中のタブを `Shift+Delete`（Mac のノートでは `fn+Shift+Delete`）か `×` ボタンで閉じる。検索は続けたまま
- **タブへの操作** — タブの結果で `Cmd+K` / `Ctrl+K` を押すと、そのタブへの操作の一覧を出す。固定する / 固定を外す、ミュートする / ミュートを外す、複製する、再読み込みする、新しいウィンドウへ移す、閉じる、URL・Markdown のリンクをコピー、ブックマークする。`Esc` で結果に戻る。固定・ミュート・音を出しているタブには、結果の行に印を出す
- **複数のタブを選ぶ** — `Shift` を押しながら `↑` / `↓` でタブの結果を選ぶ（下に件数を出す）。`Shift+Delete` で選んだすべてを閉じ、`Cmd+K` / `Ctrl+K` の操作も選んだすべてに効く。`Esc` か、検索語を変えると選択を外す
- **リンクをコピー** — 検索欄で文字を選んでいないとき、`Cmd+C` / `Ctrl+C` で選んだ結果の URL をコピーする。`Cmd+Shift+C` / `Ctrl+Shift+C` で `[タイトル](URL)` の Markdown のリンクをコピーする。複数のタブを選んでいるときは一行に一つずつ
- **同じページは1行に** — タブで開いていて、ブックマークにも履歴にもあるページは1行だけ出す。タブ > ブックマーク > 履歴 の順に残す。末尾のスラッシュと `#フラグメント` だけが違う URL は同じページとみなし、クエリ（`?id=…`）が違えば別のページとする。最近閉じたタブと Web のサジェストはまとめない
- **よく選ぶ結果を上に** — 一致度が同じくらいの結果の中では、よく・最近選んだページほど上に並べる。何を選んだかの記録（URL と日時、最大500件）はこの端末の `chrome.storage.local` にだけ保存し、同期もせず外へも送らない。シークレットウィンドウでは記録しない。設定の「選んだ記録を消す」でいつでも消せる
- **閉じたタブを戻す** — `closed` と打って `Tab` を押すと、最近閉じたタブ・ウィンドウ（最大25件）を検索できる。`Enter` で、戻る・進むの履歴ごと元に戻す（履歴から開き直すのとは違う）
- **ウィンドウを切り替える** — ウィンドウが2つ以上あるときは、タブの結果にどのウィンドウのタブか（`ウィンドウ 2`）を出す。`window` と打って `Tab` を押すとウィンドウの一覧になり、前面のタブの題名とほかのタブの数（例:「GitHub ほか12タブ」）で表示する。`Enter` でそのウィンドウを前に出す。番号は開いた順で、今のウィンドウは一覧の最後に出す
- **最近使ったタブとよく選ぶページ** — 検索欄が空のときは、最近使ったタブ（新しい順に最大5件。今のタブは出さない）を先頭に出し、続けてこの端末の選んだ記録から2回以上選んだページを最大5件出す。その後に今まで通り最近のブックマークと履歴が続く。空のときは Web のサジェストを問い合わせない
- **サイトを絞って検索** — `site:github.com react` と打つと、`github.com` とそのサブドメイン（`docs.github.com` なども）のタブ・ブックマーク・履歴だけを検索する。`site:github.com` だけなら、そのサイトのページを新しい順に出す。絞っている間は、検索欄の右にドメインを漏斗のアイコン付きで出す。Web のサジェストには `site:` を含めて打ったままの文字を渡す
- **Chrome のページを開く** — `settings`・`extensions`・`shortcuts`・`downloads`・`history`・`bookmarks`・`passwords`・`clear browsing data`・`flags`・`version` などと打つと、その `chrome://` のページを開く行が出る（`設定`・`拡張機能` のような日本語の名前でもよい）。`chrome` と打って `Tab` を押すと全部を一覧できる。一覧は拡張の中に持っていて、追加の権限は要らない
- **内蔵計算機** — `2+2` や `(12*8)+4` と入力するだけで、インラインで計算結果が表示される。`10 inch to cm`・`100 kg in lb`・`3 days in hours` のような単位の換算もできる（通貨は対象外）。結果で `Enter` を押すと値をクリップボードにコピーする。修飾キー付き（`Cmd+Enter` / `Ctrl+Enter` など）なら式を検索する
- **キーワード検索** — キーワード・空白・検索語の順に打つと（例 `gh react`）、そのサイトで検索する行が先頭に出る（`Enter`。修飾キーでの開き方もほかの結果と同じ）。ほかの結果はキーワードの後ろの語（`react`）で探して、その下に続く（「React docs」という題名のブックマークも出る）。初めから `gh` GitHub、`yt` YouTube、`w` Wikipedia、`npm` npm、`mdn` MDN が入っている。設定の「キーワード検索」で足す・書き換える・消すができる（キーワード・名前・URL。URL の `%s` が検索語（URL エンコードしたもの）に置き換わる）。キーワードは大文字小文字を区別しない。ほかの設定と同じく同期され（`chrome.storage.sync`）、ページを開くだけで Zen Search からは何も送らない
- **アドレスバーから検索** — Chrome のアドレスバーで `z` と空白を打ってから検索語を打つと、一致するタブ・ブックマーク・履歴・Chrome のページ（と `z gh react` のようなキーワード検索）が候補に出る。`Enter` で一番上を開き、矢印キーでほかを選べる。アドレスバーで新しいタブに開くキー（`Alt+Enter` など）もそのまま使える。タブはそのタブへ切り替える。候補はブラウザの中の結果だけで、ここで打った文字はサジェストのために送られない。一致するものが無いときは、`Enter` で選んだ最初の検索エンジンで検索する
- **時差と日付の計算** — `3pm JST in PST`・`10:00 tokyo to new york`・`now in london` と入力すると時刻をほかのタイムゾーンに換算し、`2026-12-25 - today`・`today + 30 days` と入力すると日数や日付を出す。タイムゾーンはよく使う略号（`JST`・`PST`・`CET` など）・主な都市（英語）・`Europe/Paris` のような IANA の名前で書ける。夏時間はその地域のとおりに扱う（夏に `PST` と打つと `GMT-7` で出る）。日付の無い時刻は元のタイムゾーンでの今日とし、元を省くと（`3pm in tokyo`）この端末のタイムゾーンを使う。日付は `today`・`tomorrow`・`yesterday`・`YYYY-MM-DD` で、日・週・月・年を足し引きできる。計算はすべてブラウザの中で行う。`Enter` で結果をコピーする
- **開発者向けの変換** — `#ff0000`・`rgb(255 0 0)` で HEX・RGB・HSL を色の見本付きで、`b64 <文字>` / `b64d <文字>` で Base64 のエンコード / デコード（UTF-8）、`urlenc <文字>` / `urldec <文字>` で URL エンコード / デコード、`uuid` で UUID を作る。`unix <数>` で Unix 時間（秒・ミリ秒）を日時に、`unix` だけで今の Unix 時間を出す。値を作れるときだけふつうの結果の上に行が出るので、`url shortener`・`uuid v4`・`unix philosophy` のような検索は今まで通り使える。行で `Enter` を押すと値をコピーする
- **`https://` なしで URL を開く** — `github.com`・`example.co.jp/path`・`localhost:3000` と入力すると、それを直接開く行が先頭に出る（`https://` を補う。`localhost` と IP アドレスは `http://`）。主要なトップレベルドメインだけを URL とみなすので、`node.js` のような語は URL として扱わない。入力した文字を検索する行はその下に残る
- **`>` でコマンド** — `>` を打つと、検索の結果の代わりにコマンドの一覧を出す。続けて打つと絞り込み（`>dup`・`>ブックマーク`）、`Enter` で実行する。コマンド: 重複したタブを閉じる・このウィンドウのほかのタブを閉じる・右側のタブを閉じる・このウィンドウのタブをドメインごとに並べ替える・すべてのウィンドウを1つにまとめる・最後に閉じたタブを開き直す・今のページをブックマークする・設定を開く・キーボードショートカットの設定を開く。タブを閉じるコマンドは閉じる数を出し（例:「重複したタブを閉じる(3)」）、固定したタブは閉じない。「今のページをブックマークする」は見ているページを「その他のブックマーク」に足し、すでにあるときは「ブックマーク済み」と出す。`>` を打っている間は、ほかのものを検索せず、サジェストのために何も送らない
- **キー操作の一覧** — `Ctrl+/`（検索欄に入力中でも使える）か、下の `?` ボタンで、使えるキー操作をすべて表示する。`Esc` はまず一覧を閉じ、次にポップアップを閉じる
- **Emacs 風のキー操作（任意）** — 設定の「キー操作」で「Ctrl+N / Ctrl+P で選択を上下」をオンにする（既定はオフ）。IME の変換中は効かない。Windows・Linux では `Ctrl+N` を Chrome が新しいウィンドウを開くキーとして先に取るため、選択が動かずウィンドウが開くことがある。`Ctrl+P` と矢印キーは使える
- **サイドパネルモード** — 検索パネルをブラウザのサイドバーに固定して常時表示。結果を選んでもパネルは閉じないので、続けてタブを切り替えられる
- **ライト / ダーク / システムテーマ** — OS の設定に合わせるか、手動で切り替え
- **ブラウザの中で検索** — タブ・ブックマーク・履歴・最近閉じたタブはブラウザの中で検索する。入力した文字はサジェストのために選んだ検索エンジンへ送られる。サイトのアイコンは Chrome の中のキャッシュから読み、インターネットから取りに行かない
- **Web のサジェストを切れる** — 設定で「Web のサジェストを取得」を外すと、入力した文字はサジェストのために送られなくなる。入力した文字を選んだ検索エンジンで検索する行は残り、その行を開いたときだけ送られる
- **軽量** — 最小限のフットプリント。ブラウジングのパフォーマンスに影響しない

---

## インストール

**Chrome:** [Chrome Web Store からインストール](https://chromewebstore.google.com/detail/zen-search/cglbkdhmcchklmmhcoekgfmalocmaabl)

### 使い方

1. `Cmd+T`（Mac）または `Ctrl+T`（Windows/Linux）で検索ポップアップを開く
2. 入力を始めると、すべてのソースから即座に結果が表示される
3. `↑` / `↓` でナビゲート、`Enter` で開く、`Esc` で閉じる
4. `Ctrl+/` でキー操作の一覧を表示

---

## このリポジトリにスターを

Zen Search が役に立ったら、GitHub スターで応援してください。他の人が見つけやすくなります。

[![GitHub stars](https://img.shields.io/github/stars/tomo-local/zen-search?style=social)](https://github.com/tomo-local/zen-search)

---

## コントリビューション

コントリビューションを歓迎します。[GitHub](https://github.com/tomo-local/zen-search) にて Issue や Pull Request をお気軽にどうぞ。

---

## 開発者向け

<details>
<summary>アーキテクチャとディレクトリ構成</summary>

[WXT](https://wxt.dev/) + React 19 + TypeScript + Tailwind CSS v4 で構築。

### ディレクトリ構成

```
src/
  entrypoints/    # 拡張機能のエントリーポイント
    popup/        # 検索UI (main.tsxがReactを起動、App.tsxがフックを統合)
    background/   # サービスワーカー (コマンド・メッセージルーティング、アドレスバーの `z` キーワード)
  features/       # ドメインごとのFeatureスコープのコンポーネントとフック
    search/       # 検索状態、結果取得、キーボード操作、ショートカット
    theme/        # テーマ管理 (useTheme, ThemeProvider)
    settings/     # 設定 (表示モード、検索エンジン選択、キーワード検索、Web サジェストのオン・オフ、Emacs 風のキー操作、選んだ記録の消去)
  services/       # サービス層 — 層設計の詳細は docs/services.md を参照
    result/       # 結果を並列で集約し、Fuse.jsで統合、同じページをまとめ、よく選ぶ順に並べる
    tab/          # chrome.tabs API のラッパー
    bookmark/     # chrome.bookmarks API のラッパー
    history/      # chrome.history API のラッパー
    session/      # chrome.sessions API のラッパー（最近閉じたタブ・ウィンドウ）
    window/       # chrome.windows API のラッパー（開いているウィンドウ。権限は不要）
    chromePage/   # Chrome のページ（chrome://settings など）の一覧。英語と日本語の名前を持つ
    suggestion/   # 外部検索サジェスト API のラッパー
    command/      # `>` から実行するコマンド（タブを閉じる・並べ替える・まとめる、今のページをブックマーク）
    action/       # 入力の解釈、mathjsによる計算・単位の換算、スキームなしで入力した URL を開くアクション・キーワード検索の行、時差・日付・開発者向けの変換
    storage/      # chrome.storage.sync のラッパー
    usage/        # 選んだ結果を chrome.storage.local に記録（この端末の中だけ）
    content/      # chrome.action.openPopupによるポップアップの開閉
    runtime/      # UIとバックグラウンド間の型付きIPCブリッジ
  shared/         # フィーチャー横断のユーティリティとUIプリミティブ
    components/   # 再利用可能なUIプリミティブ (Layout, ButtonItem, SquareIcon)
    hooks/        # 共有フック (useTranslation)
    utils/        # 純粋なユーティリティ関数 (アルゴリズムヘルパー)
    lib/          # ライブラリラッパー (i18n)
  locales/        # ロケールファイル (en.json, ja.json)
  assets/         # グローバルスタイル
```

### ローカル開発

1. リポジトリをクローン:
   ```bash
   git clone https://github.com/tomo-local/zen-search.git
   cd zen-search
   ```

2. 依存関係をインストール:
   ```bash
   pnpm install
   ```

3. 開発サーバーを起動:
   ```bash
   pnpm dev
   ```

4. ブラウザで拡張機能を読み込む。

### コマンド

```bash
pnpm dev           # 開発サーバー起動 (Chrome)
pnpm build         # Chrome向けビルド
pnpm check         # Biome lint + format (自動修正)
pnpm compile       # TypeScript 型チェック
pnpm storybook     # Storybook 起動 (port 6006)
```

</details>

---

## ライセンス

MIT ライセンス — 詳細は [LICENSE](../LICENSE) を参照してください。
