# Threads 自動投稿システム (Google Apps Script)

Google スプレッドシート + GAS で Threads への自動投稿を管理するシステムです。

## 機能一覧

- **スケジュール投稿**: スプレッドシートに日時と内容を記入するだけで自動投稿
- **複数アカウント対応**: 複数の Threads アカウントを切り替えて投稿可能
- **パフォーマンス追跡**: いいね数・閲覧数・リプライ数を自動取得
- **投稿履歴**: 全投稿の結果を自動記録
- **Claude API 連携** (オプション): AI による投稿文自動生成
- **Slack 通知** (オプション): 投稿結果を Slack に通知

## スプレッドシート構成

### 投稿スケジュールシート
| A列 | B列 | C列 | D列 | E列 | F列 | G列 |
|------|------|------|------|------|------|------|
| 投稿予定日 | 投稿予定時刻 | 投稿内容 | 投稿完了 | アカウント | 投稿ID | エラー |

### 投稿履歴シート
投稿結果が自動記録されます。

### パフォーマンスシート
投稿ごとのインサイト（いいね、閲覧数、リプライ数）が記録されます。

## セットアップ手順

### 1. Threads API の準備

1. [Meta for Developers](https://developers.facebook.com/) でアプリを作成
2. Threads API の権限を取得
3. アクセストークンとユーザー ID を取得

### 2. Google スプレッドシートの準備

1. 新しい Google スプレッドシートを作成
2. メニューから「拡張機能」→「Apps Script」を開く
3. `src/` ディレクトリ内の各 `.gs` ファイルの内容を GAS エディタにコピー:
   - `Config.gs` - 設定管理
   - `ThreadsAPI.gs` - Threads API 連携
   - `SpreadsheetManager.gs` - スプレッドシート操作
   - `Main.gs` - メイン処理・トリガー
   - `ClaudeAPI.gs` - Claude API 連携 (オプション)
   - `SlackNotifier.gs` - Slack 通知 (オプション)
   - `PerformanceTracker.gs` - パフォーマンス取得
4. `appsscript.json` の内容でマニフェストファイルを更新
   - GAS エディタの「プロジェクトの設定」→「「appsscript.json」マニフェスト ファイルをエディタで表示する」にチェック

### 3. 初期設定

1. スプレッドシートをリロード
2. メニューに「Threads 自動投稿」が表示される
3. 「Threads 自動投稿」→「初期セットアップ」でシートを自動作成
4. 「Threads 自動投稿」→「設定」で API 情報を登録

### 4. トリガー設定

「Threads 自動投稿」→「トリガー設定」で自動実行を有効化

デフォルトスケジュール:
- 毎日 9:00 - 投稿実行
- 毎日 12:00 - 投稿実行
- 毎日 18:00 - 投稿実行
- 毎日 21:00 - パフォーマンス更新

## 使い方

### 投稿をスケジュール

「投稿スケジュール」シートに以下を記入:

| 投稿予定日 | 投稿予定時刻 | 投稿内容 | 投稿完了 | アカウント |
|-----------|------------|---------|---------|----------|
| 2026/02/17 | 9:00 | 今日の投稿内容です #threads | | default |

- 「投稿完了」列は自動更新されます
- 「アカウント」列を省略すると最初に登録したアカウントが使用されます

### 複数アカウント設定

GAS のスクリプトプロパティに `THREADS_ACCOUNTS` として以下の JSON を設定:

```json
[
  {
    "name": "account1",
    "accessToken": "YOUR_TOKEN_1",
    "userId": "YOUR_USER_ID_1"
  },
  {
    "name": "account2",
    "accessToken": "YOUR_TOKEN_2",
    "userId": "YOUR_USER_ID_2"
  }
]
```

### Claude API で投稿文を生成

1. 設定画面で `ANTHROPIC_API_KEY` を登録
2. 「Threads 自動投稿」→「投稿文を AI で生成」
3. テーマとトーンを指定して生成
4. 生成された文をそのままスプレッドシートに挿入可能

### Slack 通知

1. Slack で Incoming Webhook を作成
2. 設定画面で Webhook URL を登録し、通知を有効化
3. 投稿の成功・エラーが Slack に通知されます

## ファイル構成

```
src/
├── appsscript.json          # GAS マニフェスト
├── Main.gs                  # メイン処理、メニュー、トリガー
├── Config.gs                # 設定管理 (Script Properties)
├── ThreadsAPI.gs            # Threads API 連携
├── SpreadsheetManager.gs    # スプレッドシート操作
├── ClaudeAPI.gs             # Claude API 連携 (オプション)
├── SlackNotifier.gs         # Slack 通知 (オプション)
└── PerformanceTracker.gs    # パフォーマンス取得
```

## 注意事項

- Threads API のアクセストークンには有効期限があります。長期トークンへの交換を推奨します。
- GAS の実行時間制限は 6 分です。大量投稿時はバッチを分けてください。
- API レートリミットに配慮して、投稿間に 1 秒のインターバルを設けています。
- スクリプトプロパティに保存された API キーは GAS プロジェクトにアクセスできるユーザーに表示されます。
