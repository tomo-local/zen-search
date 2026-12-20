# サービス層の設計

## 概要

zen-search のサービス層はレイヤードアーキテクチャをベースに構成されており、ブラウザ拡張機能という環境に合わせて実用的にアレンジしています。サービスは責務に応じて3つの層に分類されます。

## サービス層

### アプリケーションサービス

複数のインフラサービスを調整し、単一のユースケースを実現します。

| サービス | 責務 |
| --- | --- |
| `result` | すべてのソースサービスから並列で結果を集約し、ファジー検索を適用し、同じページをまとめ（タブ > ブックマーク > 履歴）、よく選ぶ順に並べて統合された結果一覧を返す |
| `command` | 検索欄で選んだコマンド（`Action.Command` の行）を実行する。コマンドの一覧（`COMMANDS`）を持ち、`tab` などのインフラサービスを呼ぶ |

### ドメインサービス

Chrome API や外部システムへの依存を持たない、純粋なビジネスロジックをカプセル化します。

| サービス | 責務 |
| --- | --- |
| `action` | 入力の解釈（`parseQueryIntent`：コマンド・キーワード・`site:`・変換・時差・計算・URL・ふつうの検索の順に判定）と、結果の先頭に出す操作の行（mathjs による計算・URL を開く・コマンド・コピー）の作成。アクション種別の追加にともない `result` と同様のオーケストレーターへ発展する予定です。 |

### インフラサービス

Chrome API や外部システムをラップし、型付きインターフェースとして提供します。これらのサービスは独自のビジネスロジックを持たず、Chrome の型とアプリのドメイン型の間の変換を行います。

| サービス | 責務 |
| --- | --- |
| `tab` | `chrome.tabs` のラッパー — ブラウザタブの検索・作成・アクティブ化・削除 |
| `bookmark` | `chrome.bookmarks` のラッパー — ブックマークの検索および最近のブックマークの取得 |
| `history` | `chrome.history` のラッパー — 時間範囲フィルタ付きのブラウザ履歴検索 |
| `session` | `chrome.sessions` のラッパー — 最近閉じたタブ・ウィンドウの一覧と復元 |
| `window` | `chrome.windows` のラッパー — 開いている通常のウィンドウをタブ付きで一覧にし、開いた順に番号を振る（切り替えは `tab.update` を使う） |
| `suggestion` | 外部検索サジェスト API のラッパー — 複数エンジンにまたがるサジェストの取得と重複排除 |
| `storage` | `chrome.storage.sync` のラッパー — ユーザー設定の永続化と変更購読 |
| `usage` | `chrome.storage.local` のラッパー — 選んだ結果（URL と日時、最大500件）をこの端末の中だけに記録し、消す |
| `content` | `chrome.action` のラッパー — 拡張機能のポップアップまたはサイドパネルの開閉 |
| `runtime` | `chrome.runtime` を通じた UI とバックグラウンドのサービスワーカー間の型付き IPC ブリッジ |

## データフロー

### 読み取り（検索）

```
UI
 └─ runtimeService.queryResults()
      └─ sendMessage(QUERY_RESULT)
           └─ background router        ← アプリケーション層
                └─ resultService       ← 並列で調整
                     ├─ tabService.query()
                     ├─ bookmarkService.query()
                     ├─ historyService.query()
                     ├─ sessionService.query()
                     ├─ windowService.query()
                     ├─ suggestionService.query()
                     ├─ usageService.getEntries()
                     └─ actionService.parseIntent() → calculate() / openUrl()
```

### コマンドの実行

```
UI
 └─ runtimeService.runCommand()
      └─ sendMessage(RUN_COMMAND)
           └─ background router
                └─ commandService.run() ← COMMANDS から探し、tab などを呼ぶ
```

### 書き込み（タブ操作）

```
UI
 └─ runtimeService.createTab()
      └─ sendMessage(CREATE_TAB)
           └─ background router        ← アプリケーション層
                └─ tabService.create() ← インフラ（調整不要のため直接呼び出し）
```

書き込み操作は background router から直接呼び出されます。各書き込みは Chrome API の1つの呼び出しに対応するため、調整は不要です。

## アクセスルール

### 目標アーキテクチャ

UI コンテキスト（popup・sidepanel・features）は実行時に **`runtime` サービスのみ** を参照しなければなりません。すべてのサービスロジックはバックグラウンドのサービスワーカー内でのみ実行されます。

```
[UI: popup / sidepanel / features]
        │
        │  runtime サービスのみ
        ▼
[runtime service] ──(chrome.runtime.sendMessage)──▶ [background]
                                                           │
                                         ┌─────────────────┼──────────────────┐
                                         ▼                 ▼                  ▼
                                     content           storage     result / tab / bookmark
                                                                   history / suggestion / action
```

UI コードで任意のサービスから型のみをインポートすること（`import type { ... }`）は許可されています。型はビルド時に消去されるため、実行時の依存関係は発生しません。

### 現状

コードベースは目標アーキテクチャへ移行中です。以下の乖離が残っています。

| サービス | UIから使用 | 備考 |
| --- | --- | --- |
| `runtime` | ✅ 正しい | `useControlTab`・`useSearchResults` から呼び出し |
| `storage` | ⚠️ 乖離あり | `useTheme`・`useViewMode` から直接呼び出し |
| `content` | ⚠️ 乖離あり | `popup/main.tsx` から直接呼び出し |
| その他 | ✅ 型のみ | `result`・`tab`・`bookmark`・`history`・`suggestion`・`action` |

`useTheme`・`useViewMode`・`popup/main.tsx` を変更する際は、直接のサービス呼び出しを追加せず、`runtime` を経由してルーティングしてください。

## 内部構造

各サービスは一貫したファイル構成に従います。

```
src/services/<name>/
  index.ts      # 公開 API — service.ts と types.ts のみを再エクスポート
  service.ts    # サービス実装とエクスポートされるシングルトン
  interface.ts  # サービスインターフェース（契約）
  types.ts      # リクエスト/レスポンス型・ドメイン型
  helper.ts     # 副作用のない純粋なユーティリティ関数 — 内部専用
  converter.ts  # Chrome API の型からドメイン型への変換 — 内部専用
  internal.ts   # エラークラスとロガーインスタンス — 内部専用
  container.ts  # 依存性注入（クロスサービスの依存が存在する場合のみ） — 内部専用
```

## 公開 API の制約

**サービス外からインポートできるのは `index.ts` に記載されたファイルのみです。**

`index.ts` は `service.ts` と `types.ts` のみを再エクスポートします。

```typescript
// ✅ 正しい — index.ts
export * from "./service";
export * from "./types";

// ❌ 誤り — 内部ファイルを再エクスポートしてはいけない
export * from "./helper";
export * from "./converter";
export * from "./internal";
export * from "./container";
```

外部コードはサービスのインデックス経由でのみインポートしなければなりません。

```typescript
// ✅ 正しい — インデックス経由でインポート
import { tabService } from "@/services/tab";
import type { Tab } from "@/services/tab";

// ❌ 誤り — 内部ファイルを直接インポート
import { fuseFilter } from "@/services/tab/helper";
import { TabServiceError } from "@/services/tab/internal";
import { toTab } from "@/services/tab/converter";
```

`helper.ts`・`converter.ts`・`internal.ts`・`container.ts` はサービスの実装詳細であり、そのサービスディレクトリの外部からアクセスしてはいけません。

### この制約がある理由

各サービスは `index.ts` を通じて意図的な公開インターフェースを提供しています。インポートをその範囲に限定することで、以下の3つの保証が得られます。

- **リファクタリングの自由** — `helper.ts`・`converter.ts` などの内部ファイルは、サービス外に影響を与えることなく自由にリネーム・分割・削除できます。外部コードが直接インポートできる状態では、リファクタリングのたびに呼び出し元が壊れるリスクが生じます。
- **カプセル化** — `internal.ts` にはエラークラスとロガーが含まれています。これらを外部に公開すると、サービスの内部実装が漏れ出し、サービス間に暗黙の結合が生まれます（例: `tab` サービスの外で `TabServiceError` をキャッチするなど）。
- **契約の単一の情報源** — `index.ts` は、そのサービスが安定した API として提供するものを明示的に宣言する場所です。そこに記載されていないものは、意図的に不安定（実装詳細）として扱われます。

## 設計の考え方

### なぜ tab/bookmark/history はインフラサービスに分類されるのか

これらのサービスは Chrome API の薄いラッパーです。Chrome の生の型（`chrome.tabs.Tab`・`chrome.bookmarks.BookmarkTreeNode` など）をアプリのドメイン型に変換しますが、ビジネスロジックは持ちません。いつ呼ぶか・どう組み合わせるかという判断は `result` サービスまたは background router が担います。

### なぜ result は tab/bookmark/history の上位に位置するのか

`result` は複数のソースを調整する唯一のサービスです。`Promise.allSettled` で並列にクエリを実行し、結果をマージし、ファジー検索を適用します。これらはすべて Chrome API の関心事ではなく、アプリケーション層の関心事です。

### action の将来の方向性

現在の `action` は計算処理のみを持つドメインサービスです。アクション種別が増えるにつれ（単位変換・URL操作など）、`action` は `result` と同様のオーケストレーター（アプリケーションサービス）へ発展する予定です。各ハンドラーは可能な限り純粋関数として実装し、外部 API が必要なハンドラーはインフラサービスとして扱います。

```
src/services/action/         ← 将来の構成
  service.ts                 ← オーケストレーター（result と同様）
  types.ts
  handlers/
    calculation.ts           ← 現在のロジック（純粋なドメイン）
    conversion.ts            ← 将来（単位・通貨変換）
    ...
```

### なぜ UI からのアクセスを runtime のみに限定するのか

バックグラウンドのサービスワーカーは Chrome API に対して安定した長期アクセスを持つ唯一のコンテキストです。すべてのサービス呼び出しをバックグラウンド経由にすることで、サービスワーカーのライフサイクルに起因するタイミング問題を回避し、UI コードを Chrome API の依存から解放します。

### トレードオフ

- `storage` は現在 UI フック（`useTheme`・`useViewMode`）から直接アクセスされています。これは `chrome.storage.onChanged` の購読をリアクティブな状態更新のために UI コンテキストで実行する必要があるためです。移行が進むにつれて解消される予定です。
- `converter.ts` はレイヤードアーキテクチャの観点ではファクトリに相当しますが、実用的なシンプルさを優先して純粋関数のファイルとして管理しています。
