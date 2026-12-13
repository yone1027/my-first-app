# 株価ポータル 詳細設計書(草案)

- 版: 草案 v0.18(2026-12-04)
- 変更履歴
  - v0.1 作成
  - v0.2 スプリント1の確定作業(1)。技術スタック(§2)を確定し、この Mac の実測(§2.1)と採用しなかった案(§2.2)を追記。判定ラベルの正本を `verdicts.csv` に確定し実測値に差し替え(§7.1)、売買代金の集計範囲を確定(§6.4)、`period` の既定を `13w` に、業種の太字を上位3と下位3に(§5.2・§5.6)。§12.3 を「確認してほしいこと」から「決定・反映済み」に書き換えた
  - v0.3 スプリント1の確定作業(2)。§12.2 の仮置き13件をすべて確定。土曜の処理中にスリープさせない仕組みを追加(§10.1)。キャッシュの対象を明確化し索引方式の実測値を追記(§5.5)。差分の再計算を設定に外出し(§6.2)。TradingView の URL を実機で検証(§8.7)。設定ファイルに `[aggregate]` を追加(§3.3)
  - v0.4 設定ファイルに `[theme]` を追加(§3.3)。`GET /api/theme` と設定画面 G-30 の URL を追加(§5.2・§8.1)。色は `lib/theme.ts` で CSS 変数として扱い、ハードコードしない方針にした(§8.4)
  - v0.5 `uv` の入れ方を公式の配布バイナリに変更(§2.1・§2.2・§10.3)。`brew install uv` はこの環境向けの bottle が無く、LLVM 込みのソースビルドになるため
  - v0.6 `pmset repeat` の引数の書式を修正(§10.1・§10.3)。曜日は `MTWRFSU` の1文字ずつ、時刻は `HH:mm:ss`。あわせて文書中の外部コマンド(`scutil`・`caffeinate`・`launchctl`・`git archive`・`StartCalendarInterval`)を man と実行で検証した
  - v0.7 実機に初めて導入して見つかった3件を修正(§10.3)。書き出す版を `origin/main` に、仮想環境は入れ替えた**あと**に作る(shebang に絶対パスが焼き込まれるため)、最後に `/api/health` で起動を確かめる。zsh の置換修飾子の落とし穴も記載
  - v0.8 主体別売買動向(§6.7)と10年国債利回り(§6.8)を実物で確認して実装。金額は千円単位、`Section` は8種類で「東証全体」は `TokyoNagoya`、公表は木曜が83%で対象週から6日後が最多。財務省の全期間 CSV は `data/` の下。ドル円は日本銀行に直接取得できる CSV が無いことが分かり、取得元を未定として記載
  - v0.10 来週の買い注文の候補の成績(G-24)を追加。週次の処理に手順4 `evaluate` を足し(§4)、判定のルールと出力の形を §6.11 に、API を §5.2 に書いた。あわせて、集計が週の数の減少で止まる不具合(§6.10)と、基準日が毎週1週遅れる不具合(§4.2)を直した
  - v0.9 実機に入れて見つかった2件を修正。`launchctl bootout` のあとは消えるのを待ってから `bootstrap` する(§10.3)。財務省の当月の CSV は毎回取る(§6.8。全期間版は前月までしか入っていない)
  - v0.11 選定基準の札に、本書どおりの基準(`chart_levels_only`・`min_risk_atrd`・`exclude_disc_in_hold`、上限 99 は札にしない)を追加(§7.2)
  - v0.13 クラウド版(Cloudflare Pages)を追加(§13)。週次の処理に手順5 `publish` を足した
  - v0.14 launchd から動く `publish` が node を見つけられず失敗した(10/24・10/31)。`install.sh` が週次のジョブの PATH に node の場所を書き込むようにした(§13.3)
  - v0.15 画面の見た目とレイアウトを作り直した(基本設計書 v0.14)。左のメニュー・下のタブバー・今週のまとめ(`/`)・判定表の1行の一覧と買いの数の並べ替え・書体の同梱・色の `accent` を足した(§8.1・§8.2・§8.6・§8.9)
  - v0.16 株数の目安の資金を保存しないようにした(2026-11-30。§8.1・§8.8)
  - v0.17 買いシミュレーション(基本設計書 v0.16 の G-25・§5.11・§7.3)の作りを追加した(§14)。記録は D1 に置き、読み書きはクラウド版の Pages Functions だけが行う。Mac のポータルはそこへ取り次ぐ。週次の処理に手順5 `sim` を足し、`publish` を手順6 にした(§4)。判定表の行に基準日の終値 `close` を足した(§5.2)
  - v0.18 取り次ぎ先 `sim_base_url` を必須にした(§14.4・§14.8・§14.10)。本番に入れたとき、既定の `https://<project>.pages.dev`(`stockportal.pages.dev`)が他人のサイトで、サービストークンを付けた要求を1回送ってしまったため
  - v0.12 株式分割の直後に J-Quants の `MktCap` が分割の比率を二重にかけた値になることへの備えを、PER の時価総額に足した(§6.6)。`to=` が同じキャッシュが複数あるときは範囲の長いものを読むようにした(§6.1)
- もとにした文書
  - 基本設計書 [docs/basic-design.md](basic-design.md) v0.8
  - 要件定義書 [docs/requirements.md](requirements.md) v0.40
  - 既存の出力の実物(2026-09-26 に確認): `TechnicalAnalysis/output/screen/20260925/`、`TechnicalAnalysis/output/candidates/20260925/`、`J-Quants/output/selection/picks_20260925.*`、`J-Quants/data/raw/`、`J-Quants/data/panel/`
- 作成者: yone1027
- 状態: **草案**。基本設計書の**未決**・**仮置き**は、この文書でもそのまま書く。この文書で新しく決めた値(技術スタック・ファイルの形・API など)も、確定するまでは**仮置き**とする(§12.2 に一覧)。

この文書は、基本設計書で決めた「使う人から見た動き」を、**どう作るか**を決める。対象は、構成・技術スタック・プログラムの分け方・バッチの中身・ファイルの形・API・画面の部品・計算の手順・エラーの扱い・テストである。

**対象はスプリント1(ローカル版)**。クラウド版で変わる所は、その旨を書いて残す。

---

## 1. 設計の方針

| # | 方針 | 理由 |
|---|---|---|
| D1 | **既存の2つのプロジェクトのコードとファイルには手を入れない。** 読むだけにする。既存のスクリプトは、コマンドとして呼び出すだけにする | 要件 §6.1 |
| D2 | **分析のロジックをポータルに複製しない。** 判定・局面・指値の段・基準で落ちた理由などは、既存の出力に書かれたものをそのまま使う。ポータルが計算するのは、市場概況の集計(F1)と、表示のための簡単な計算(基本設計書 §6)だけ | 要件 §7 保守 |
| D3 | **表示の約束(R1〜R6)をデータの形でも守る。** API は合計点・総合判定・買い判定の数の列を返さない。買い判定の数は、画面の中で絞り込みのためだけに数える | 要件 §4.0 |
| D4 | **17:00ルールは集計の側で守る。** 市場概況の集計は、各週について「その週の最終営業日の17:00に使えたデータ」だけで値を作り、保存する。サーバーと画面は、保存された値をそのまま使う | 要件 R3・§5.2 |
| D5 | **期間(13・26・52週)に依存する計算はサーバーで行う。** 集計は週ごとの値(期間に依存しない値)だけを保存する | 期間を足すときに集計を作り直さずに済む |
| D6 | **スプリント1の画面と API は、クラウド版でもそのまま使える形にする。** データの読み元だけを差し替えられるように、読み込みを1か所(リーダー)にまとめる | 要件 §3.1 |

---

## 2. 技術スタック(2026-09-26 **確定**。要件定義書 §9-1 の未決を解消した)

| 層 | 使うもの | 選んだ理由 |
|---|---|---|
| サーバー | Python 3.12 + FastAPI + uvicorn | 既存の資産がすべて Python で、CSV・JSONL・npz をそのまま読める。API とファイル配信を1つのプロセスで済ませられる |
| 集計のバッチ | Python 3.12 + pandas + numpy + httpx | サーバーと同じ環境で動かす。J-Quants のキャッシュ(`.json.gz`)とパネル(`.npz`)を読む |
| Python の環境 | **`uv` が管理する Python 3.12** + ポータル専用の仮想環境 | 既存の anaconda(Python 3.9.13)に部品を足すと、既存の分析に影響するおそれがある。`uv` は自前で Python を持つので、anaconda・Homebrew のどちらにも依存しない。版をロックでき、数年後も同じ環境を作り直せる。既存のスクリプトは anaconda の Python で呼ぶ(§4.4) |
| 画面 | SvelteKit(`adapter-static` で静的な SPA に書き出す)+ TypeScript | 要件 §6.2 の候補。書き出した静的ファイルを FastAPI が配るので、動かすプロセスは1つで済む。クラウド版では静的ホスティングにそのまま載る |
| チャート | Apache ECharts | 積み上げ棒と線の重ね描き(左右2軸)、ヒートマップ、凡例での表示切り替えが1つの部品でできる。TradingView Lightweight Charts はヒートマップと積み上げ棒がないため使わない(ローソク足を描く画面はない) |
| データの保存 | ファイル(CSV・JSON)。DB は置かない | 1人で使い、書き込みは週1回のバッチだけ。データは小さい(市場概況の全履歴で数MB) |
| 常駐と定期実行 | launchd(ユーザーの LaunchAgent) | 既存の一括分析と同じ仕組み。ログイン時の自動起動と、土曜 3:00 の起動ができる |
| テスト | pytest(Python)、Vitest(画面の計算と書式) | §11 |

- Node.js は画面を書き出すときだけ使う。動かすときには要らない。

### 2.1 この Mac の実測(2026-09-26 に確認)

| 項目 | 実測 | 対応 |
|---|---|---|
| anaconda | `/Users/yone/opt/anaconda3` Python 3.9.13、pandas 1.4.4、numpy 1.21.5 | ここには何も足さない。既存のスクリプトを呼ぶときだけ使う(§4.4) |
| 既存バッチの Python | `TechnicalAnalysis/scripts/run_weekly.sh` が `PYTHON=/Users/yone/opt/anaconda3/bin/python3` と明示している | ポータルの環境を分けても既存の実行に影響しない |
| Python 3.12 | **入っていない**(あるのは anaconda 3.9.13 / Homebrew 3.14.7 / OS 標準 3.9.6) | `uv python install 3.12` で `uv` に入れさせる |
| `uv` | **入っていない** | **公式の配布バイナリで入れる**: `curl -LsSf https://astral.sh/uv/install.sh \| sh`(`~/.local/bin/uv` に置かれる) |

- **`brew install uv` は使わない(2026-09-26 修正)。** Homebrew の `uv` は macOS 15.7 / arm64 向けの bottle が提供されておらず、Rust のツールチェーンごとソースからビルドを始める(LLVM のビルドに入り、1〜3時間かかる)。実際に踏んだため、公式の配布バイナリに切り替えた。
  - 確認した内容: `brew info --json=v2 uv` の `bottle.stable.files` が空(版 0.12.19)。ビルド依存は `pkgconf` と `rust`。
  - 公式インストーラーはビルド済みバイナリを置くだけなので数秒で終わる。Homebrew にも依存しない。
  - `~/.local/bin` が PATH に入っていないときは、`~/.zshrc` に追記する(インストーラーが案内する)。
| Node.js | v24.21.0(nvm)、npm 11.19.0 | 画面のビルドにそのまま使える。nvm 管理なので launchd の環境からは見えないが、ビルドは手元で行うので問題ない(§10.3) |
| launchd | `com.yone.technicalanalysis.screen.plist` のみ | 同じ仕組みでポータルの2つ(常駐・週次)を足す(§10.1) |

### 2.2 採用しなかった案(2026-09-26 検討)

| 層 | 採らなかった案 | 理由 |
|---|---|---|
| Python | Homebrew の Python 3.14.7 を使う | 3.14 は出たばかりで、一部のライブラリのビルド済みパッケージが未提供のことがある。`brew upgrade` で版が上がってしまうリスクもある |
| Python | 既存の anaconda に FastAPI を足す | pandas 1.4.4 / numpy 1.21.5 のままになり、ライブラリを入れた拍子に既存の一括分析が壊れるおそれがある |
| `uv` の入れ方 | `brew install uv` | この環境向けの bottle が無く、ソースからのビルド(LLVM 込み)になる。公式の配布バイナリを使う(§2.1) |
| 画面 | Vite + Svelte(SvelteKit なし) | 依存は減るが、SvelteKit の `adapter-static` はクラウド版で静的ホスティングにそのまま載せられる利点があるため、案のまま SvelteKit を採る |
| 画面 | ビルドなしの素の HTML + CDN の ECharts | npm の老朽化がない反面、977行の表の絞り込み・根拠の開閉・凡例の状態管理をすべて自分で書くことになり、コード量が増える |

---

## 3. システム構成

### 3.1 全体の図

```
┌──────────────────────── Mac ─────────────────────────────────────────────┐
│                                                                          │
│ [launchd] com.yone.technicalanalysis.screen(既存・土曜 3:00)              │
│      └─ TechnicalAnalysis/scripts/run_weekly.sh → output/screen/<日付>/   │
│                                                                          │
│ [launchd] com.yone.stockportal.weekly(新規・土曜 3:00)                    │
│      └─ 週次の後続の処理 stockportal.batch.weekly                          │
│           0. 一括分析の完了を待つ(最大3時間)                               │
│           1. TechnicalAnalysis/scripts/candidates.py  → output/candidates/ │
│           2. J-Quants/scripts/weekly_picks.py         → output/selection/  │
│           3. 市場概況の集計 stockportal.batch.aggregate                    │
│                 ├ 読む: J-Quants/data/raw/(株価・銘柄一覧・TOPIX・          │
│                 │        取引カレンダー・決算短信)                          │
│                 ├ 取る: J-Quants 投資部門別、財務省、日本銀行、EIA         │
│                 └ 書く: /Users/yone/StockPortal/data/market/               │
│           4. 注文候補の成績 stockportal.batch.evaluate                     │
│                 ├ 読む: output/selection/picks_*、J-Quants の日足         │
│                 └ 書く: /Users/yone/StockPortal/data/evaluation/           │
│           → 実行状況: /Users/yone/StockPortal/data/status/                 │
│                                                                          │
│ [launchd] com.yone.stockportal.server(新規・ログイン時に起動、落ちたら再起動)│
│      └─ uvicorn stockportal.app(0.0.0.0:8765)                            │
│           ├ /api/*  上の出力を読んで JSON を返す(読むだけ)                  │
│           └ /*      画面(SvelteKit の書き出し)                              │
└──────────────────────────────────────────────────────────────────────────┘
        ↑ http://localhost:8765            ↑ http://<Mac の名前>.local:8765
      Mac のブラウザ                     同じ家の Wi-Fi のスマホ
```

- ポートは **8765**(2026-09-26 確定)。実測で未使用を確認した。他プロセスの待ち受け(AirPlay の 5000・7000、Orca の 6768)とも衝突しない。

### 3.2 置き場所

| 置き場所 | 中身 | git で管理 |
|---|---|---|
| このリポジトリ(`my-first-app/`) | サーバー・バッチ・画面のコード、launchd の雛形、設定の見本 | する |
| `/Users/yone/StockPortal/` | 動かすための設定、秘密情報、集計の結果、実行状況、ログ | しない |
| `/Users/yone/J-Quants/`、`/Users/yone/TechnicalAnalysis/` | 既存のプロジェクト(読むだけ) | しない(要件 §8) |

#### リポジトリの中

```
my-first-app/
├─ docs/                       要件定義書・基本設計書・この文書
├─ server/
│  ├─ pyproject.toml
│  ├─ stockportal/
│  │  ├─ app.py                FastAPI の組み立て(ルーター・ミドルウェア・画面の配信)
│  │  ├─ config.py             設定ファイルの読み込み(§3.3)
│  │  ├─ security.py           接続元の制限(§9.1)
│  │  ├─ api/                  market.py / weekly.py / search.py / status.py
│  │  ├─ readers/              ファイルを読んで内部の形にする(§7)
│  │  │    screen.py / picks.py / candidates.py / market.py / calendar.py / status.py
│  │  ├─ calc/                 期間に依存する計算(§5.6)
│  │  └─ batch/
│  │       ├─ weekly.py        週次の後続の処理(§4)
│  │       └─ aggregate/       市場概況の集計(§6)
│  │            __main__.py / weeks.py / turnover.py / topix.py / valuation.py
│  │            investor.py / indicators.py / sources/(jquants.py, mof.py, boj.py, eia.py)
│  └─ tests/
├─ web/                        SvelteKit(§8)
│  └─ src/ routes/ lib/
├─ deploy/
│  ├─ launchd/                 com.yone.stockportal.server.plist / com.yone.stockportal.weekly.plist
│  └─ install.sh               仮想環境の作成、画面の書き出し、plist の配置と読み込み
└─ config/config.example.toml
```

#### `/Users/yone/StockPortal/`(リポジトリの外)

```
StockPortal/
├─ config.toml                 設定(§3.3)
├─ .env                        EIA などの API キー(J-Quants のキーは置かない)
├─ app/                        リポジトリの動かす版(install.sh が置く。§10.3)
├─ data/
│  ├─ evaluation/              来週の買い注文の候補の成績(§6.11)
│  ├─ market/                  市場概況の集計の結果(§6.9)
│  ├─ raw/                     集計が新しく取るデータのキャッシュ(投資部門別・財務省・日本銀行・EIA)
│  └─ status/                  週次の後続の処理の実行状況(§4.6)
└─ logs/                       サーバーとバッチのログ(§10.2)
```

### 3.3 設定ファイル(`/Users/yone/StockPortal/config.toml`)

コードにパスを直接書かない(要件 §6.1)。見本は `config/config.example.toml`。

```toml
[server]
host = "0.0.0.0"
port = 8765
allowed_hosts = ["localhost", "127.0.0.1", "stockportal.local"]   # Host ヘッダーで受け付ける名前(§9.1)

[paths]
screen_dir     = "/Users/yone/TechnicalAnalysis/output/screen"
candidates_dir = "/Users/yone/TechnicalAnalysis/output/candidates"
selection_dir  = "/Users/yone/J-Quants/output/selection"
jquants_raw    = "/Users/yone/J-Quants/data/raw"
jquants_env    = "/Users/yone/J-Quants/.env"
portal_data    = "/Users/yone/StockPortal/data"
logs           = "/Users/yone/StockPortal/logs"

[batch]
python_existing = "/Users/yone/opt/anaconda3/bin/python3"   # 既存のスクリプトを呼ぶ Python
wait_screen_max_minutes = 180
wait_screen_poll_seconds = 60
step_timeout_minutes = { candidates = 120, weekly_picks = 180, aggregate = 60 }

[aggregate]
exclude_markets = ["0105", "0109"]   # 集計から外す市場区分。TOKYO PRO MARKET と ETF・REIT など(§6.4)
recompute_weeks = 4                  # 毎週さかのぼって作り直す週数(§6.2)

[theme]
# 色の既定値(基本設計書 §4.8)。端末ごとの上書きは設定画面 G-30(localStorage)で行う。
bg           = "#F5F3EE"
surface      = "#FFFFFF"
surface_alt  = "#F7F5F0"
text         = "#1C1B19"
text_sub     = "#57534A"
text_muted   = "#6B675E"
border       = "#E4E1D8"
border_strong = "#D6D2C7"
font_family  = '"BIZ UDPGothic", sans-serif'
# 判定のラベル(背景/文字の組)
buy_bg      = "#F7E3DC"
buy_fg      = "#B1442A"
sell_bg     = "#DFE9F2"
sell_fg     = "#2F6690"
neutral_bg  = "#EEECE6"
neutral_fg  = "#57534A"
unknown_bg  = "#FFFFFF"
unknown_fg  = "#6B675E"
conflict_bg = "#F0E4EE"
conflict_fg = "#7A4B72"
# チャートの面(文字ではないので画面案の値のまま)
up   = "#B5452B"
down = "#2F6690"
# 市場区分
prime    = "#2E4057"
standard = "#3E8E7E"
growth   = "#9A5B8F"
# 主体(海外投資家・個人・投資信託・事業法人・信託銀行・証券会社の自己売買)
investors = ["#2E4057", "#E0912F", "#3E8E7E", "#9A5B8F", "#8DB3D9", "#C9B37E"]

[schedule]
delayed_after = "SAT 12:00"     # これを過ぎても前の週のままなら「更新が遅れています」(基本設計書 §4.3)

[api]
jquants_per_minute = 100
jquants_fins_per_minute = 60
```

---

## 4. 週次の後続の処理(`stockportal.batch.weekly`)

### 4.1 処理の流れ

```
起動(土曜 3:00、launchd。caffeinate -i -m -s で包む。§10.1)
 │
 ├─ 基準日を決める(§4.2)
 ├─ 二重起動を防ぐ(ロックファイル data/status/weekly.lock。あれば終わる)
 ├─ 一括分析の完了を待つ(§4.3)
 │     └ 3時間待ってもそろわない → 手順1・2は「skipped」、手順3・4だけ動かす
 ├─ 手順1 candidates.py   ─┐
 ├─ 手順2 weekly_picks.py ─┤
 ├─ 手順3 市場概況の集計   ─┼─ 前の手順が失敗しても、次の手順は動かす(要件 §6.1)
 ├─ 手順4 注文候補の成績   ─┤
 ├─ 手順5 買いシミュレーションの判定 ─┤ [cloud] enabled のときだけ(§14.6)。そうでなければ skipped
 ├─ 手順6 クラウド版に送る ─┘ [cloud] enabled のときだけ(§13)。そうでなければ skipped
 └─ 実行状況を書く(§4.6)。ロックファイルを消す
```

- 手順4 も、手順2 が更新した日足のキャッシュを使う(§6.11)。
- 手順3 は、手順2 が更新した株価のキャッシュを使う(要件 §6.1)。手順2 が失敗したときも手順3 は動かし、キャッシュにある週までを集計する。その週が右端に来ないときは、画面の「更新が遅れています」で分かる(§5.7)。

### 4.2 基準日の決め方
- J-Quants の取引カレンダーのキャッシュ(§6.1)から、「今日を含めず、最終営業日の 17:00 を過ぎた、いちばん新しい週の最終営業日」を基準日とする。
  - 土曜 3:00 に動かせば、通常はその週の金曜。祝日の週は木曜など。
  - キャッシュは手順1・2 が `--as-of` の日までしか更新しないので、土曜 3:00 の時点では前の週で止まっている。キャッシュの最後の営業日が前日より前なら、直近3週のカレンダーを J-Quants(`/markets/calendar`)から取って補う。キャッシュには書かない。取れなければキャッシュだけで決める(2026-10-10 に 10-02 を選び、10-09 の注文候補・パターン候補が作られなかった)。
- 手順1・2 には、この基準日を `--as-of` で渡す。既存のスクリプトが自分で決める基準日と食い違わないようにするため。
- 手動で動かすときは `--as-of YYYY-MM-DD` で指定できる(§4.7)。

### 4.3 一括分析の完了の待ち方
- `screen_dir/<基準日 YYYYMMDD>/` に `verdicts.csv` と `report.md` の**両方**がそろったら、完了とみなす(要件 §6.1)。
- 60秒ごとに確かめる。最大180分待つ(設定 `wait_screen_*`)。
- 一括分析と同じ 3:00 に起動するので、最初の約40分は待つことになる。

### 4.4 各手順の呼び出し

| 手順 | コマンド(作業フォルダ) | Python | 時間の上限 | 成功の条件 |
|---|---|---|---|---|
| 1 | `scripts/candidates.py --as-of <基準日>`(`/Users/yone/TechnicalAnalysis`) | 既存の anaconda | 120分 | 終了コード 0 かつ `candidates/<YYYYMMDD>/candidates.csv` がある |
| 2 | `scripts/weekly_picks.py --as-of <基準日>`(`/Users/yone/J-Quants`) | 既存の anaconda | 180分 | 終了コード 0 かつ `selection/picks_<YYYYMMDD>.md` がある |
| 3 | `python -m stockportal.batch.aggregate --as-of <基準日>`(`/Users/yone/StockPortal/app/server`) | ポータルの仮想環境 | 60分 | 終了コード 0 かつ `data/market/manifest.json` の `latest_week_end` が基準日 |
| 4 | `python -m stockportal.batch.evaluate --as-of <基準日>`(`/Users/yone/StockPortal/app/server`) | ポータルの仮想環境 | 10分 | 終了コード 0 かつ `data/evaluation/picks.json` の `as_of` が基準日 |
| 5 | `python -m stockportal.batch.sim --as-of <基準日>`(`/Users/yone/StockPortal/app/server`) | ポータルの仮想環境 | 10分 | 終了コード 0 かつ `data/sim/last.json` の `as_of` が基準日(§14.6) |
| 6 | `python -m stockportal.batch.publish --as-of <基準日>`(`/Users/yone/StockPortal/app/server`) | ポータルの仮想環境 | 30分 | 終了コード 0 かつ `data/status/publish_<YYYYMMDD>.json` がある(§13.3) |

- 手順1・2 は `subprocess.run` で呼び、標準出力とエラーを、そのまま手順ごとのログに書く(§10.2)。
- 時間の上限を超えたら、そのプロセスを止めて「timeout」とする。
- 手順2 のログは、既存の約束どおり J-Quants 側にも出る(`output/logs/weekly_<基準日>.log`)。ポータルはそれを消したり動かしたりしない。

### 4.5 launchd の設定(`com.yone.stockportal.weekly.plist`)
- `StartCalendarInterval`: `Weekday=6, Hour=3, Minute=0`(土曜 3:00)。
- `ProgramArguments`: ポータルの仮想環境の Python で `-m stockportal.batch.weekly`。
- Mac がスリープしていて 3:00 を逃したときは、launchd の仕組みで、起きたときに1回動く。そのときも手順は同じ(基準日は §4.2 で決まるので、遅れても結果は変わらない)。

### 4.6 実行状況の記録(`data/status/weekly_<YYYYMMDD>.json`)

```json
{
  "as_of": "2026-09-25",
  "started_at": "2026-09-26T03:00:02+09:00",
  "finished_at": "2026-09-26T04:52:10+09:00",
  "screen_ready_at": "2026-09-26T03:38:40+09:00",
  "steps": [
    {"name": "candidates",   "status": "ok",      "started_at": "…", "finished_at": "…", "exit_code": 0, "log": "logs/weekly/20260925_candidates.log"},
    {"name": "weekly_picks", "status": "failed",  "started_at": "…", "finished_at": "…", "exit_code": 1, "log": "…"},
    {"name": "aggregate",    "status": "ok",      "started_at": "…", "finished_at": "…", "exit_code": 0, "log": "…"}
  ]
}
```

- `status` は `ok` / `failed` / `timeout` / `skipped` / `running`。
- 手順を始めるたびに書き直す(途中で止まっても、どこまで進んだか分かるようにする)。書くときは、一時ファイルに書いてから名前を変える(§6.10)。
- サーバーは、この記録を「最終更新」と「更新が遅れています」の表示に使う(§5.7)。

### 4.7 手動での実行
- `python -m stockportal.batch.weekly --as-of 2026-09-25 [--only aggregate] [--no-wait]`
  - `--only`: 指定した手順だけ動かす(やり直し用)。
  - `--no-wait`: 一括分析の完了を待たない。
- 市場概況の集計だけを、過去の全週について作り直す: `python -m stockportal.batch.aggregate --rebuild`。初めて動かすときも、これを使う。

---

## 5. サーバー(API)

### 5.1 組み立て
- `app.py` で次を組み立てる。
  1. 接続元の制限のミドルウェア(§9.1)
  2. API のルーター(`/api/...`)。受け付けるのは `GET` だけ
  3. 画面の配信。`web/build/` の静的ファイルを配る。どのファイルにも当たらない URL には `index.html` を返す(画面の側で URL を解釈する。§8.1)
- 応答は gzip で圧縮する(FastAPI の `GZipMiddleware`。1KB 以上)。
- すべての応答に `X-Robots-Tag: noindex` を付ける(クラウド版の準備。基本設計書 §9)。

### 5.2 API の一覧

| API | 使う画面 | 中身 |
|---|---|---|
| `GET /api/status` | 全画面(ヘッダー) | データの時点・最終更新・遅れ(§5.7) |
| `GET /api/market/japan?period=13w` | G-11 | 売買代金のカード、TOPIX と売買代金の週足、配分、主体別(東証全体)、EPS・PER、指標 |
| `GET /api/market/segments?period=13w` | G-12 | 区分ごとのシェアと PER、主体別(区分ごと) |
| `GET /api/market/sectors?period=13w&scope=all` | G-13 | 業種の一覧とヒートマップ |
| `GET /api/weekly/dates` | G-21〜G-24 | 基準日の一覧と、その週にそろっているデータ |
| `GET /api/weekly/{date}/verdicts` | G-21 | 判定表の全行、絞り込みの選択肢、失敗した銘柄 |
| `GET /api/weekly/{date}/verdicts/{code}` | G-21(根拠) | その銘柄の手法ごとの結果(シグナル・根拠・注意) |
| `GET /api/weekly/{date}/picks` | G-22 | 注文の前提、候補、指値の段、参考、検証の限界。候補ごとに成績(`outcome`。§6.11。まだ無ければ `null`) |
| `GET /api/weekly/evaluation` | G-24 | 来週の買い注文の候補の成績。全期間の一覧(基準日の新しい順)と集計(§6.11) |
| `GET /api/weekly/{date}/candidates` | G-23 | 買い候補の全行 |
| `GET /api/search?q=...` | ヘッダー | 銘柄の候補(最大10件) |
| `GET /api/theme` | 全画面 | `config.toml` の `[theme]`(色と書体。基本設計書 §4.8) |
| `GET /api/health` | (見張り用) | `{"ok": true}` |
| `/api/sim/*` | G-21・G-25・注文の入力 | 買いシミュレーションの記録(2026-12-03 追加)。Mac ではクラウド版へ取り次ぐだけ(§14.4)。一覧は §14.3 |

- `period` は `13w` / `26w` / `52w`(**既定 `13w`**。2026-09-26 確定)。`scope` は `all` / `prime` / `standard` / `growth`(既定 `all`)。`date` は `YYYY-MM-DD` か `latest`(既定 `latest`)。
- パラメータが不正なときは、既定値に置き換えて返す(基本設計書 §3.1)。応答の `params` に、実際に使った値を入れる。画面はそれで URL を直す。
- `GET /api/weekly/{date}/verdicts` の各行に、基準日の終値 `close` を足す(2026-12-03。注文の入力で使う)。J-Quants の日足のキャッシュ `equities__bars__daily/date=<基準日>.json.gz` の調整前の `C`。読めなければ `null`。ファイルは基準日ごとに1つで、`FileCache` で覚える。
- 数値は、丸めずに返す。書式(丸め・3桁区切り・符号)は画面の側で行う(§8.5)。値がないときは `null`。

### 5.3 市場概況の API の応答(抜粋)

`GET /api/market/japan?period=52w`

```jsonc
{
  "params": {"period": "52w", "weeks": 52, "recent": 8},
  "as_of_week": {"start": "2026-09-21", "end": "2026-09-25"},
  "weeks": [ {"start": "2025-09-29", "end": "2025-10-03", "days": 5, "short": false}, … ],   // 52件
  "turnover": {
    "latest": 3.37e13, "avg13": 3.04e13, "ratio13": 1.11, "percentile": 71,
    "series": [3.1e13, …], "ma13": [2.9e13, …]
  },
  "topix": {"close": [...], "ma13": [...], "ma26": [...], "ma52": [...]},
  "allocation": [ {"segment": "prime", "share_latest": 81.2, "share_change_pt": -0.8}, … ],
  "investors": {
    "section": "all", "latest_published": {"start": "2026-09-14", "end": "2026-09-18", "pub_date": "2026-09-25"},
    "subjects": [
      {"key": "foreigners", "series": [1.2e11, …, null], "total": 1.52e12, "avg_recent": …, "avg_period": …}, …
    ],
    "summary": {"up": ["foreigners", "trust_banks"], "down": ["individuals"]}
  },
  "valuation": {"per": [...], "eps": [...], "n_target": 3512, "n_excluded_loss": 214,
                "per_change": 1.3, "eps_change_pct": 3.1, "topix_change_pct": 8.2, "per_change_pct": 5.0},
  "indicators": [ {"key": "jgb10y", "values": [...], "latest": 1.62, "change": 17, "unit": "bp", "last_obs": "2026-09-25"}, … ]
}
```

- `series` などの配列は、`weeks` と同じ並び・同じ長さにする。未公表の週やデータのない週は `null`。
- 主体ごとの週の値(`subjects[].series`)は、6つとも返す。主体を選んで積み上げ直すのは画面の中で行う(§8.4)。
- `summary` は、6つとも表示しているときの要約。主体を外しても要約は変えない(2026-09-26 確定)。凡例で主体を外すのは見やすさのための操作なので、要約(事実の記述)は変えない。

### 5.4 週次の分析結果の API の応答(抜粋)

`GET /api/weekly/2026-09-25/verdicts`

```jsonc
{
  "date": "2026-09-25",
  "methods": [                                    // 並び順は §7.1 の表のとおり(固定)
    {"key": "granville", "label": "グランビル", "timeframe": "週足"}, …
  ],
  "universe_count": 977,
  "rows": [
    {"code": "8306", "name": "三菱ＵＦＪフィナンシャル・グループ", "market": "prime", "s33": "7050",
     "market_cap_oku": 440767,
     "v": {"granville": ["buy", "買い③"], "earnings-breakout": ["neutral", "…"], "flag-pennant": ["conflict", "…"], … }}
  ],
  "failed": [ {"code": "…", "name": "…", "reason": "…"} ]
}
```

- 判定は `buy` / `neutral` / `sell` / `unknown` / `conflict` の5つの記号で返す。画面で日本語のラベルにする。
- 全行(約1,000行、gzip で約60KB)を1回で返す。絞り込み・並べ替え・ページ送りは画面の中で行う(§8.6)。
- 買い判定の数・合計点の項目は**返さない**(D3)。

`GET /api/weekly/2026-09-25/verdicts/8306`

```jsonc
{
  "code": "8306",
  "methods": {
    "granville": {"verdict": "buy", "phase_label": "買い③(…)", "timeframe": "weekly",
                  "premise": "週足・13週線・判定に使う範囲は直近8本",
                  "signals": [ {"date": "2026-09-18", "direction": "buy", "name": "…", "basis": "…", "provisional": true,
                                "evidence": [ {"label": "…", "date": "…", "values": {"C": 3714.0}} ] } ],
                  "notes": ["…"]},
    "flag-pennant": {"flag": {…}, "pennant": {…}}          // 2つの結果をそのまま並べる(§7.2)
  }
}
```

### 5.5 ファイルの読み込みとキャッシュ
- リーダー(`readers/`)は、読んだ結果をメモリに持つ。キーは「ファイルのパスと更新時刻(mtime)とサイズ」。どれかが変わったら読み直す。
  - バッチがファイルを書き換えても、サーバーを再起動せずに新しい値を返せる。
- `results.jsonl`(1週あたり16〜30MB)は、全部をメモリに持たない。最初に1回読み、銘柄コード → **最後の行**のファイル内の位置(バイト)の索引だけを作る(要件 §5.3)。根拠の API では、その位置から1行だけ読む。
  - 実測(2026-09-26。`screen/20260925/results.jsonl` 15.9MB・977銘柄): 全件を辞書に載せると **49MB** 消費するが、索引だけならメモリは実質ゼロで、1銘柄の取り出しは **0.2ミリ秒**。索引の作成は 0.1 秒未満。
- 市場概況の集計の結果(§6.9)は、全部を読んで pandas の表で持つ(全履歴でも数MB)。
- キャッシュは、ファイルごとに最新の1つだけを持つ。基準日を切り替えて過去の週を見たときは、直近の**8週分**まで持つ(LRU。2026-09-26 確定)。
  - 8週分を持つ対象は、**小さいファイルと索引だけ**にする。`verdicts.csv`(1週約290KB)・`report.md`・`universe.csv`・`candidates.csv`・`picks_*.md` と、`results.jsonl` の索引。8週分で合計3MB程度に収まる。
  - `results.jsonl` の**中身**は、どの週についてもメモリに載せない(上の索引方式)。8週分を辞書に載せると約400MB になるため。

### 5.6 期間に依存する計算(`calc/`)
基本設計書 §6 の式を、次の手順で計算する。

1. 集計の結果から、最新の確定した週を右端に、N 週(N = 13・26・52)を切り出す。移動平均線は、集計の側で全履歴から計算済みのものを使う(期間より前の週も使う。基本設計書 §5.1 (3))。
2. R = 2・4・8 として、直近 R 週と期間 N 週の平均を取る。
3. データのない週(`null`)は、平均・合計から外す(基本設計書 §4.10「ある週だけで計算する」)。
4. 期間の中での位置(パーセンタイル)は、`round(100 × (直近の週以下の週の数) ÷ (値のある週の数))`。
5. 期間の変化(EPS・PER・指標)は、期間の最初と最後の「値のある週」どうしで計算する。

6. 業種の太字の対象は、期間平均比の**上位3と下位3**(2026-09-26 確定。基本設計書 §5.3)。応答では業種ごとに `emphasis: "top" | "bottom" | null` を付けて返し、画面は閾値を持たない。
   - 固定の閾値(当初の仮置きは12%)は使わない。期間が長いほどシェアの振れ幅が広がるため、1つの値では3つの期間に共通して使えない。実測(直近12週 × 33業種)では |期間平均比| の中央値が 13週 13.2%・26週 16.3%・52週 24.6% で、12% 以上になる業種は 13週 18.2・26週 20.8・52週 28.1(33業種中)だった。

- ここで作った値だけを返す。丸めない。

### 5.7 データの時点と「更新が遅れています」(`GET /api/status`)

```jsonc
{
  "now": "2026-09-26T13:05:00+09:00",
  "expected_week_end": "2026-09-25",
  "market": {"data_week_end": "2026-09-25", "last_updated": "2026-09-26T04:52:10+09:00", "delayed": false},
  "weekly": {"latest_date": "2026-09-25", "last_updated": "2026-09-26T04:10:31+09:00", "delayed": false,
             "steps": {"screen": "ok", "candidates": "ok", "weekly_picks": "failed", "aggregate": "ok"}}
}
```

| 項目 | 決め方 |
|---|---|
| `expected_week_end` | 取引カレンダーで、今の時刻より前に最終営業日の17:00を過ぎた、いちばん新しい週の最終営業日 |
| `market.data_week_end` | `manifest.json` の `latest_week_end` |
| `market.last_updated` | `manifest.json` の `generated_at` |
| `weekly.latest_date` | 基準日の一覧(§7.1)のいちばん新しい日 |
| `weekly.last_updated` | その基準日の `verdicts.csv`・`picks_*.csv`・`candidates.csv` の更新時刻のうち、いちばん新しいもの |
| `delayed` | 今が「`expected_week_end` の週の土曜 12:00」(設定 `delayed_after`)を過ぎていて、データの週が `expected_week_end` より古い。または、実行状況(§4.6)でその画面の元になる手順が `failed` / `timeout` |

- `weekly.steps` は、§4.6 の `steps`(**配列**)を `{手順の名前: status}` に直して返す。§4.6 の形をそのまま読むこと。
  - 実装のとき、この API を先に書いて `steps` を辞書だと思い込み、テストで取り違えが出た(2026-09-26)。形を変えるときは両方を直す。

- 画面は、この API をページを開くたびに1回呼ぶ。自動では呼び直さない(基本設計書 §7.1)。

### 5.8 銘柄の検索(`GET /api/search`)
- 検索の対象: 最新の銘柄一覧(`jquants_raw/equities__master/` のいちばん新しい `date=*.json.gz`)。ETF・REIT(`0109`)、TOKYO PRO MARKET(`0105`)は除く。
- 一括分析の対象かどうか: 最新の基準日の `universe.csv` に載っているか。
- 照合の手順
  1. 入力と銘柄名を、どちらも NFKC で正規化し、英字は大文字にする(`Ｓａｎｓａｎ` と `Sansan` が一致するように)。
  2. 入力が4〜5文字の英数字なら、コードの前方一致を先に並べる。コードは5桁の末尾の `0` を落とした4桁で比べる(`287A0` → `287A`)。
  3. 次に、銘柄名の部分一致。一致した位置が前の方ほど上に並べる。
  4. 最大10件。
- 応答: `[{"code": "287A", "name": "…", "market": "growth", "in_universe": false}]`。

### 5.9 エラーの応答

| 状況 | HTTP | 本文 | 画面の動き |
|---|---|---|---|
| その基準日のフォルダ・ファイルがない | 404 | `{"error": "no_data", "detail": "picks"}` | そのタブに「この週のデータはありません」 |
| 存在しない基準日 | 404 | `{"error": "no_such_date", "latest": "2026-09-25"}` | 最新の基準日で開き直し、「指定した基準日のデータはありません」 |
| 市場概況の集計の結果がない | 503 | `{"error": "not_built"}` | 各カードに「データを読み込めませんでした」 |
| ファイルの形が想定と違う(列がない等) | 500 | `{"error": "bad_format", "file": "…"}` | 同上。ログに列名などを書く |
| 存在しない API | 404 | `{"error": "not_found"}` | — |
| 家の外からの接続 | 403 | 本文なし | 画面は出ない(§9.1) |

- 例外はすべて1か所(例外ハンドラー)で受け、スタックトレースは応答に入れず、ログにだけ書く。

---

## 6. 市場概況の集計(`stockportal.batch.aggregate`)

### 6.1 入力

| データ | 読む場所 | 形 |
|---|---|---|
| 株価四本値(全銘柄。`Va`・`MktCap`) | `jquants_raw/equities__bars__daily/date=YYYY-MM-DD.json.gz` | `{"fetched_at", "path", "params", "data": [{Date, Code, …, Va, MktCap, …}]}` |
| 上場銘柄一覧(区分 `Mkt`/`MktNm`、`S33`) | `jquants_raw/equities__master/date=YYYY-MM-DD.json.gz` | 同上。**週に1回程度**の日付で保存されている(2016-11 から 884 件) |
| TOPIX | `jquants_raw/indices__bars__daily__topix/` のうち `to=` がいちばん新しいファイル(同じなら `from=` が古い、範囲の長いもの) | `data: [{Date, O, H, L, C}]` |
| 取引カレンダー | `jquants_raw/markets__calendar/` のうち `to=` がいちばん新しいファイル(同じなら `from=` が古い、範囲の長いもの) | `data: [{Date, HolDiv}]` |
| 決算短信 | `jquants_raw/fins__summary/date=YYYY-MM-DD.json.gz` | `data: [{DiscDate, DiscTime, Code, DocType, CurPerType, FNP, NxFNp, …}]` |
| 投資部門別情報 | J-Quants `/equities/investor-types` を**集計が取る**。キャッシュは `portal_data/raw/investor_types/` | §6.7 |
| 国債利回り(10年) | 財務省 `jgbcm_all.csv`(履歴)・`jgbcm.csv`(当月)を取る。キャッシュは `portal_data/raw/mof/` | §6.8 |
| ドル円(17時・中値) | 日本銀行 時系列統計 API を取る。キャッシュは `portal_data/raw/boj/` | §6.8 |
| WTI スポット | EIA Open Data API v2 を取る。キャッシュは `portal_data/raw/eia/` | §6.8 |

- J-Quants のキャッシュは**読むだけ**。足りない日付があっても、集計は J-Quants の株価を取りに行かない(取るのは手順2 の `weekly_picks.py` の役目。D1)。足りない日は、その日がない週として扱い、ログに警告を書く。
- 銘柄一覧は、各日について「その日以前でいちばん近い日付の一覧」を使う(基本設計書 §6.4)。17:00ルールに照らしても、過去の日付の一覧は、その日に使えたものである。
- API キー: J-Quants は `jquants_env`(既存の `.env`)の `JQUANTS_API_KEY` を読む。EIA は `/Users/yone/StockPortal/.env` の `EIA_API_KEY`。キーはログに書かない。

### 6.2 処理の手順

```
1. 取引カレンダーから週の一覧を作る(weeks.csv)                     §6.3
2. 新しく取るデータを取る(投資部門別・財務省・日本銀行・EIA)          §6.7, §6.8
   └ 取れなかったものは、前回のキャッシュで続ける。manifest に記録する
3. 週ごとの売買代金を、全体・区分・業種ごとに合計する(turnover.csv)   §6.4
4. TOPIX の週の終値と移動平均線(topix.csv)                          §6.5
5. EPS・PER(valuation.csv)                                          §6.6
6. 主体別売買動向(investors.csv)                                    §6.7
7. 指標(indicators.csv)                                             §6.8
8. manifest.json を書き、一時フォルダを本番のフォルダに入れ替える       §6.9, §6.10
```

- 普段(土曜の実行)は、**差分だけ**計算する。前回の結果を読み、最後の **4週**(設定 `[aggregate] recompute_weeks`)を計算し直して、それより新しい週を足す(2026-09-26 確定)。
  - さかのぼって作り直す理由は、すでに集計した週の値が後から変わることがあるため。(1) 主体別売買動向は対象週の翌週に公表される(1週遅れ。要件 F1-9)。(2) F1-7 の3つの指標は公表が不定期に遅れる。(3) J-Quants のキャッシュが後から直ることがある。
  - **4週は実測に基づく数字ではない。** (1) の1週遅れには2週で足りるが、(2)(3) には上限がないため余裕を見た値である。キャッシュのファイル更新時刻から訂正の幅を測ろうとしたが、10年分を一括取得した跡と区別できなかった(2026-09-26 に確認)。
  - 設定で変えられるようにしておき、実運用で足りないと分かったときはコードを直さずに増やす。
- `--rebuild` のときは、キャッシュにある最も古い週(2016-09 ごろ)から全部を計算する。

### 6.3 週の作り方(`weeks.csv`)
- 週は、月曜〜日曜の暦の週で区切り、その中の営業日(`HolDiv` が `1` または `2`)を、その週の営業日とする。
  - `HolDiv=2` は半日立会。営業日に数える(基本設計書 §6.5)。
- `week_end` = その週の最終営業日。`days` = 営業日の数。`short` = `days < 5`。
- 確定: その週の `week_end` の 17:00(JST)を過ぎていれば確定。集計は確定した週だけを出力する(基本設計書 §6.1)。
- 営業日が1日もない週(年末年始など)は作らない。

### 6.4 売買代金(`turnover.csv`)
- 各営業日の株価四本値から、`Va`(円)を銘柄ごとに取る。
- その日の銘柄一覧(§6.1)で、銘柄ごとに区分と S33 業種を付ける。
- **集計の対象から外す銘柄**(2026-09-26 **確定**。要件定義書 §9-8 を解消した)
  - `Mkt` が `0109`(ETF・REIT など)、`0105`(TOKYO PRO MARKET)の銘柄。既存のパネル(`J-Quants/swing/panel.py` の `EXCLUDED_MARKETS`)と同じ範囲にする。
  - 銘柄一覧に載っていない銘柄(ログに件数を書く)
  - 外す区分の一覧は設定(`[aggregate] exclude_markets`)に書き、あとから設定だけで変えられるようにする(既定は `["0105", "0109"]`)。
  - 実測(2026-09-26。直近260営業日を5日おきにサンプル、計 449 兆円): `0109` は全体の **5.19%**(月ごとに 3.70%〜6.87%)、`0105` は **0.00003%**。`0109` の 545 銘柄はすべて業種コードが `9999`(その他)で業種の段に落ちず、売買代金の上位は 1570 NEXT FUNDS 日経レバレッジ指数(単独で全体の 1.47%)など指数連動・レバレッジ型の ETF である。業種への資金の移動を見る画面(F1-6)の趣旨に合わないため外す。判定表(F2)と母集団が揃う利点もある。
- **東証が公表する売買代金には一致させない**(2026-09-26 確定)。J-Quants の銘柄ごとの `Va` の合計をそのまま使う。F1-6 で見るのは金額そのものではなくシェア(割合)なので、絶対値が公表値とずれていても差し支えない。画面には「集計の範囲」の注記を出す(基本設計書 §5.1)。
- 週・区分・業種ごとに `Va` を合計する。出力する組み合わせは次のとおり。

| `scope` | `s33` | 意味 |
|---|---|---|
| `all` | `ALL` | 全体(G-11 の売買代金) |
| `prime` / `standard` / `growth` | `ALL` | 区分の合計(G-11 の配分、G-12) |
| `all` | 業種コード | 全市場の業種(G-13 の「全市場」) |
| `prime` / `standard` / `growth` | 業種コード | 区分の中の業種(G-13 で区分を選んだとき) |

- 区分の対応(`Mkt` → `scope`): `0111` → `prime`、`0112` → `standard`、`0113` → `growth`。
- **2022年4月の市場再編より前の区分**(東証1部・2部・マザーズ・JASDAQ)は、`scope` に `legacy_1st` などの別の値で保存し、新区分には読み替えない。画面での並べ方は**未決**(基本設計書 §10.4-6)。決まるまでは、G-11・G-12 の区分の表示は、新区分がある週(2022-04-04 の週から)だけを描く(**仮置き**)。
  - 旧区分のコードの一覧は**要確認**(銘柄一覧のキャッシュの 2022-03 以前から拾う)。

### 6.5 TOPIX(`topix.csv`)
- 週の終値 = その週の最終営業日の `C`。
- 13週線・26週線・52週線 = 週の終値の単純移動平均。その週を含む直近 k 週。k 週そろわない週は `null`。
- 全履歴で計算して保存する(期間より前の週を使うため)。

### 6.6 EPS・PER(`valuation.csv`)

**各週について、各銘柄の「その週の時点で最新の会社予想の当期純利益」を決める**

1. 決算短信を、開示の日時 `DiscDate` + `DiscTime`(JST)の順に並べる。
2. その週の `week_end` の 17:00 までに開示されたもののうち、銘柄ごとに最後の1件を採る(17:00ルール。要件 F1-8)。
3. その1件から、使う予想の値を次で決める。
   - `DocType` が **`FYFinancialStatements_*`(本決算)のとき: 翌期の予想 `NxFNp`**。
   - それ以外(四半期の決算、予想の修正): 当期の予想 `FNP`。
   - 値が空のときは、その銘柄の予想はないものとする。
   - **注意**: 翌期の予想の項目名は **`NxFNp`**(小文字の p)である。キャッシュの実物で確認した(2026-09-26)。当初 `NxFNP` と書いていた要件定義書 F1-8 も実物に合わせて直した(§12.3)。
   - **`CurPerType` ではなく `DocType` で見分ける(2026-09-26 確認・修正)。** 当初は「`CurPerType` が `FY`」としていたが、実物では `EarnForecastRevision`(予想の修正)にも `CurPerType` が `FY` のものがあり、その場合に入っているのは**当期**の予想 `FNP` である。直近60ファイルを数えた結果は次のとおり。

| `DocType` | 件数 | `FNP` 有 | `NxFNp` 有 |
|---|---|---|---|
| `1Q/2Q/3QFinancialStatements_*` | 3,570 | 3,362 | 0 |
| `FYFinancialStatements_*` | 418 | 0 | 374 |
| `EarnForecastRevision` | 325 | 209 | 0 |
| `DividendForecastRevision`・`REITEarnForecastRevision` | 108 | 0 | 0 |

   - 配当だけの修正(`DividendForecastRevision`・`REITEarnForecastRevision`)は、どちらの項目も空なので読み飛ばす。
4. 予想の値が 0 より大きい銘柄を**対象**、0 以下を**除いた赤字予想**、予想がない銘柄は数えない。

**合計する**
- 時価総額 = その週の最終営業日の `MktCap`。
  - **`MktCap` の単位は百万円(2026-09-26 確定)。** `verdicts.csv` の「時価総額(億円)」と6銘柄で突き合わせ、`MktCap ÷ 100 = 億円` が比 1.0000 で一致した。`FNP`・`NxFNp` は**円**の文字列(例: 平和堂 `'9800000000'` = 98億円)。
  - したがって `時価総額(円) = MktCap × 1_000_000`。PER はこれを利益の合計(円)で割る。
  - **株式分割の直後の食い違いを直す(2026-10-19 追加)。** 2026-09-29 の分割(東京エレクトロン 1:5 など)で、10/1〜10/5 の `MktCap` が分割の比率をもう一度かけた値(5倍など)になっていた。J-Quants から取り直しても同じで、10/9 には直っている。このため 10/2 の週の PER が 19.9(前後の週は 18.2〜18.3)になっていた。
    - 銘柄ごとに、前に見た週の株数(`MktCap ÷ C`)を持ち回す。今週の株数がその 1.5 倍を超えて変わったら、間の日の `AdjFactor` で割り戻した株数と比べる。
    - それとも 1.5 倍を超えて食い違えば、割り戻した株数 × 終値を時価総額とする(`SplitGuard`)。
    - 直すのは、間に分割(`AdjFactor ≠ 1`)があった銘柄だけ。第三者割当などで株数が本当に変わった銘柄(2026-09-09 の日本板硝子、3.6倍)は直さない。
    - 分割と同じ時期に株数が本当に変わったときに直し続けないよう、2週続けて同じ株数なら J-Quants の値を正とする。
    - 10年分を作り直すと15件が直り、目に見えて変わったのは 10/2 の週だけだった(PER 19.90 → 18.13。ほかは 0.05 以内)。
- 対象銘柄について、週・区分(`all` と3つの区分)ごとに、`mktcap_sum`・`np_sum`・`n_target`・`n_excluded_loss` を出す。
- `per = mktcap_sum ÷ np_sum`。`eps = TOPIX の週の終値 ÷ per`(`all` だけ)。
- 集計の対象から外す銘柄は、§6.4 と同じにする。

**確かめ方**
- 実装したら、JPX の「規模別・業種別 PER・PBR」(月次)と、月末の週の値を突き合わせる(要件 F1-8 の要確認)。差が大きいときは、単位と対象銘柄を見直す。

### 6.7 主体別売買動向(`investors.csv`)

**2026-09-27 に実物で確認し、実装した。** 以下はすべて実測にもとづく。

- 取り方: `/equities/investor-types` を、前回のキャッシュの最後の週から今日まで取る。初回(`--rebuild`)は10年前から取る。
  - **契約の範囲外を指定すると 400 が返る。** 本文に `Your subscription covers the following dates: 2016-09-27 ~` が入るので、その日付を読み取って1回だけやり直す。
  - 履歴の長さ: **2016-09-20 の週から**(スタンダードプランは10年前まで)。
  - 流量: 100回/分に抑え、429 のときは60秒以上待つ(要件 §7)。
  - API キーは既存の `J-Quants/.env` の `JQUANTS_API_KEY` を読む。新しく置かない。キーはログに書かない。
- 17:00ルール: 公表日 `PubDate` の 17:00 より後にしか使えない。集計は、実行した時刻にすでに使える週だけを出す。
  - **`PubDate` は木曜が 83%**(1,855/2,368件)、金曜 404件、残りはまれ。
  - **公表の遅れは、対象週の最終営業日から6日後が最多**(1,772件)。7日 431件、最大18日。つまり画面では**常に1週以上前の週が最新**になる。
- **金額の単位は千円。** 出力では円に直す(`× 1000`)。同じ週・同じ区分について、投資部門別の `TotTot`(売り+買い)と、自前の売買代金×2 を6組で突き合わせ、比が 873〜1002 になった(グロースは 988・1002)。プライムがやや低いのは、投資部門別が委託+自己で東京・名古屋の合計であるため。
- 主体の対応(実物の項目名)。各主体に `Sell`・`Buy`・`Tot`・`Bal` があり、使うのは差引(`Bal`)。

| `subject` | 画面の名前 | 項目(差引) |
|---|---|---|
| `foreigners` | 海外投資家 | `FrgnBal` |
| `individuals` | 個人 | `IndBal` |
| `investment_trusts` | 投資信託 | `InvTrBal` |
| `business_cos` | 事業法人 | `BusCoBal` |
| `trust_banks` | 信託銀行 | `TrstBnkBal` |
| `proprietary` | 証券会社の自己売買 | `PropBal` |
| `other` | その他(画面では出さない) | `InsCoBal` + `BankBal` + `OthFinBal` + `OthCoBal` |

- 区分の対応(`Section`)。8種類すべてを確認した。

| `Section` | `scope` | 件数 | 期間 |
|---|---|---|---|
| `TokyoNagoya` | `all` | 520 | 2016-09-20〜(全期間) |
| `TSEPrime` / `TSEStandard` / `TSEGrowth` | `prime` / `standard` / `growth` | 各232 | 2022-04-04〜 |
| `TSE1st` / `TSE2nd` / `TSEMothers` / `TSEJASDAQ` | `legacy_*` | 各288 | 〜2022-04-01 |

  - **「東証全体」は `TokyoNagoya`(東京・名古屋の公式の合計)をそのまま使う。** 3区分を足して作らない。全期間にわたって連続しているので、市場再編をまたいでつながる。
- 項目名・区分の値の対応表は、コードに直接書かず、`aggregate/investors.py` の先頭の表にまとめる(API の形が変わったとき、そこだけ直す)。
- 出力: 週(`week_start`・`week_end`)・`section`・`subject` ごとに `balance_yen` と `pub_date`。
- **画面の要約は「値のある直近 R 週」で作る。** 公表が1週以上遅れるため、期間の右端の数週はいつも空になる。生の最後の R 週で平均を取ると、要約が常に空になった(2026-09-27 に踏んだ。§5.3)。

### 6.8 日本をとりまく指標(`indicators.csv`)

| `indicator` | 取り方 | 週の値 |
|---|---|---|
| `jgb10y` | 財務省の CSV(Shift_JIS。日付は和暦 `R8.9.25` の形)。`jgbcm_all.csv` は初回だけ、以後は `jgbcm.csv`(当月)を取る。「10年」の列 | その週の最終営業日の値。なければ、その週の中でいちばん新しい日の値(2026-09-26 確定) |
| `usdjpy` | **未定(2026-09-27 時点)**。下の「ドル円の取得元」を参照 | 同上 |
| `wti` | EIA API v2 `petroleum/pri/spt`、系列 `RWTC`(日次)。**無料の API キーが必要**(`/Users/yone/StockPortal/.env` の `EIA_API_KEY`) | 同上 |

- 出力: 週・指標ごとに `value` と `obs_date`(実際に使った日)。
- その週の値がまだ公表されていないときは、行を出さない。次の週の集計で埋まる(要件 §6.1)。
- 画面の「◯月◯日の週までの値」は、`obs_date` がある最後の週から作る(基本設計書 §4.10。2026-09-26 確定)。実際の公表の遅れの幅は、指標をまだ取得していないため測れていない(§12.4 の要確認)。
- 取れなかったとき(接続できない・形が違う)は、前回のキャッシュで続け、`manifest.json` の `sources` にエラーを書く。集計全体は失敗にしない。
- 利用条件(財務省の CSV)・更新の時刻は**要確認**(要件 F1-7)。

#### 10年国債利回り(2026-09-27 に実装)
- URL は2つ。**全期間は `data/` の下にある**(`https://www.mof.go.jp/jgbs/reference/interest_rate/data/jgbcm_all.csv`)。当月は `.../interest_rate/jgbcm.csv`。`interest_rate/jgbcm_all.csv` は 404 になる(実際に踏んだ)。
- キーも登録も不要。Shift_JIS、`基準日,1年,2年,…,10年,…` の形。列は名前で探す。
- 和暦の日付(`R8.9.25`)を西暦にする。元年の対応: R → 2018+年、H → 1988+年、S → 1925+年。平成31年4月30日と令和元年5月1日の境目も正しく変換できることを確かめた。
- 実測: 全期間 9,929日分(1986-07-05〜2026-08-31)、当月15日分。合わせて 9,944日分。
- **当月の CSV は毎回取る(2026-09-27 修正)。** 全期間の CSV は**前月まで**しか入っていない。初回に全期間だけ取って当月を飛ばすと、今月の週が埋まらない(実際に踏んだ)。全期間の CSV は、無いときと `--rebuild` のときだけ取る。
- 取ったファイルは `portal_data/raw/mof/` にそのまま保存し、取れなかったときはそこから読み直す。

#### ドル円の取得元(**未定**。2026-09-27 に調査)
当初「日本銀行 時系列統計データ検索サイトの API」と書いていたが、**日本銀行は直接取得できる CSV を公開していない**。
- 日本銀行「外国為替市況(日次)」: 直近70営業日分は **PDF のみ**。長期は時系列統計データ検索サイトへの案内だけ。
- 時系列統計データ検索サイト: `famecgi2` のフォーム操作が前提。系列コードは `FM08'FXERM**` の形だと分かったが、安定した URL での取得方法は未確認。
- 財務省の「外国為替相場」: **外国為替平衡操作(介入実績)**のページで、為替レートそのものではない。日次のドル円は公表していない。
- みずほ銀行のヒストリカルデータ(`quote.csv`): 403 で取得できない。

決めるまでは `usdjpy` の行を出さず、`manifest.json` の `sources.boj` に理由を残す。画面はそのカードだけ空にする。

### 6.9 出力のファイル(`/Users/yone/StockPortal/data/market/`)

どれも UTF-8(BOM なし)の CSV。1行目は列名。日付は `YYYY-MM-DD`。金額は円(整数)。

| ファイル | 列 | 行の数の目安 |
|---|---|---|
| `weeks.csv` | `week_start, week_end, days, short` | 約520 |
| `turnover.csv` | `week_end, scope, s33, turnover_yen, n_codes` | 約520 × (4 + 4×33) ≒ 7万 |
| `topix.csv` | `week_end, close, ma13, ma26, ma52` | 約520 |
| `valuation.csv` | `week_end, scope, mktcap_sum, np_sum, n_target, n_excluded_loss, per, eps` | 約520 × 4 |
| `investors.csv` | `week_start, week_end, section, subject, balance_yen, pub_date` | 約260 × 4 × 7 |
| `indicators.csv` | `week_end, indicator, value, obs_date` | 約520 × 3 |
| `manifest.json` | 下の例 | — |

```json
{
  "schema_version": 1,
  "generated_at": "2026-09-26T04:52:10+09:00",
  "as_of": "2026-09-25",
  "latest_week_end": "2026-09-25",
  "datasets": {
    "turnover":   {"latest_week_end": "2026-09-25"},
    "valuation":  {"latest_week_end": "2026-09-25"},
    "investors":  {"latest_week_end": "2026-09-18", "latest_pub_date": "2026-09-25"},
    "indicators": {"jgb10y": "2026-09-25", "usdjpy": "2026-09-24", "wti": "2026-09-22"}
  },
  "sources": {"boj": {"ok": false, "error": "timeout", "used_cache_until": "2026-09-24"}},
  "warnings": ["2026-09-24: 株価のキャッシュがない"]
}
```

- `schema_version` は、列を変えたら上げる。サーバーは知らない版を読んだら 503(`not_built`)にする。

### 6.10 書き込みの手順(画面に途中の状態を見せない)
1. `data/market.tmp/` に全ファイルを書く。
2. 行数と `manifest.json` を確かめる(前回より週が減っていないか、など)。
   - 週は数ではなく中身で比べる。取引カレンダーのキャッシュは契約の範囲(10年)で先頭が毎週ずれるので、いちばん古い週が落ちるのは正常(2026-10-10 に 521 → 520 で止まった)。
   - 止めるのは次のとき: 週がなくなった / いちばん新しい週が戻った / 途中の週が抜けた / 先頭で減った週が、末尾で増えた週 + 2 より多い。
3. `data/market/` を `data/market.prev/` に名前を変え、`data/market.tmp/` を `data/market/` に名前を変える。
4. `data/market.prev/` を消す。
- 途中で失敗したら `data/market/` はそのまま残る。サーバーは前の週までの値を出し続ける。

### 6.11 来週の買い注文の候補の成績(`stockportal.batch.evaluate`。2026-10-10 追加)
週次の処理の手順4。過去のすべての `picks_<基準日>.md` の候補について、指値で買えたか・目標と損切りのどちらに届いたかを判定する(要件 F2-4、基本設計書 §5.8)。

**入力**
- `selection_dir/picks_<YYYYMMDD>.md` と `.csv`(`readers/picks.py` で読む。基準日が `--as-of` 以前のものすべて)。
- 注文の値段は **md の1つ目の表の値段**(「買いの指値」「損切り」「目標」の行。例: 1,690円・1,593円・1,858円)。実際に注文する値段のため(2026-10-10 決定)。CSV の `entry` などは丸める前の値で、1円ずれることがある。md から読めないときだけ CSV の値で代える。
- 注文の有効期間は md の「注文の有効期間: A〜B」。
- 日足は J-Quants のキャッシュ `equities__bars__daily/date=YYYY-MM-DD.json.gz` の**調整前**の `O`・`H`・`L`・`C`(読むだけ。D1)。`--as-of` より後の日は使わない。値が付かなかった日(売買停止)は、その銘柄の足に入れない。

**判定のルール**(J-Quants `swing/engine.py` の `simulate_one` と同じ。指値買いだけ。環境が別なので `batch/evaluate/rules.py` に移した)
1. 約定: 有効期間の日を順に見て、寄り付きが指値以下なら寄り付きで、安値が指値以下なら指値で約定する。一度も届かなければ「未約定」。期間がまだ終わっていなければ「注文中」。
2. 約定した日は損切りだけを見る。約定値が損切り以下ならその値段で、安値が損切り以下なら損切りの値段で、その日に損切り。
3. 翌営業日から、毎日この順に見る: 寄りが損切り以下 → 寄りで損切り / 寄りが目標以上 → 寄りで目標 / 安値が損切り以下 → 損切りの値段で損切り / 高値が目標以上 → 目標の値段で目標 / 保有20営業日目 → 終値で期限。**同じ日に両方に届いたら損切り**(保守的)。
4. リターンは 決済の値段 ÷ 約定の値段 − 1。手数料は含めない。
5. **勝ち・負けは損益の符号で決める**。期限の売りもプラスなら勝ち、そうでなければ負け(2026-10-10 決定)。決済の理由(目標・損切り・期限)は `reason` として別に持つ。
6. 期間中に `AdjFactor` が 1 以外の日(株式分割・併合)があれば、値段を比べられないので「評価できない」にする。

**状態**: `ordering`(注文中)/ `unfilled`(未約定)/ `holding`(保有中。直近の終値と含み損益)/ `win`(勝ち)/ `lose`(負け)/ `unknown`(評価できない。理由を `note` に)。

**出力** `data/evaluation/picks.json`(一時ファイルに書いてから名前を変える)
```json
{
  "as_of": "2026-10-09",
  "generated_at": "2026-10-10T19:55:28+09:00",
  "rows": [
    {"date": "2026-10-02", "code": "6058", "name": "ベクトル", "sector_name": "サービス業", "rank": 2,
     "entry": 2039, "stop": 1922, "target": 2242, "order_start": "2026-10-05", "order_end": "2026-10-09",
     "p_fill": 0.62, "p_target": 0.31, "p_stop": 0.38,
     "status": "lose", "reason": "stop", "fill_date": "2026-10-05", "fill_price": 2039,
     "exit_date": "2026-10-08", "exit_price": 1922, "ret": -0.0574, "days_held": 3,
     "last_date": null, "last_close": null, "note": null}
  ]
}
```
- 決済済みのものも**毎回計算し直す**(状態を持たない)。候補は週に0〜3件、読む日足は数十日分なので数秒で終わる。
- 集計(`GET /api/weekly/evaluation` の `summary`。`readers/evaluation.py`)は件数を数えるだけ: 候補の数、約定の数と約定率(注文中と評価できないものを除く)、勝ち・負けとその理由の内訳、保有中・未約定・注文中の数、決済した注文の平均リターン、予測の平均(`p_fill`・`p_target`・`p_stop`)と実際の割合。点数や順位は作らない(R1・R2・R5)。

---

## 7. 既存の出力の読み方(`readers/`)

### 7.1 一括分析(`readers/screen.py`)

**基準日の一覧**
- `screen_dir` の下で、名前が `YYYYMMDD`(8桁の数字だけ)のフォルダを探す。`20260911_trial` などは読まない。
- `verdicts.csv` と `report.md` の両方があるフォルダだけを、基準日とする。
- `GET /api/weekly/dates` では、基準日ごとに、`picks_<日付>.md` と `candidates/<日付>/candidates.csv` があるかも返す(タブの件数と「この週のデータはありません」に使う)。

**`verdicts.csv` の読み方**
- 文字コードは BOM 付き UTF-8。
- 先頭の5列は `コード, 銘柄名, 市場, 業種コード, 時価総額(億円)`。
- 残りの列は、手法ごとに「`手法名(時間軸)`」と「`手法名_局面`」の2列。**列の順番は画面の順と違う**(実物はボリンジャーバンドが先)ので、列名で探す。
  - 列名を `^(.+)\((日足|週足)\)$` で分け、手法名と時間軸を取る。時間軸はそのまま見出しに出す(要件 §5.3「データの時期の注意」)。
- 手法名の対応と、画面の順

| 順 | `key` | `verdicts.csv` の手法名 | `results.jsonl` のキー | 画面の名前 |
|---|---|---|---|---|
| 1 | `granville` | グランビルの法則 | `granville` | グランビル |
| 2 | `earnings-breakout` | 決算ブレイクアウト | `earnings-breakout` | 決算ブレイクアウト |
| 3 | `flag-pennant` | フラッグ/ペナント | `flag-pattern` と `pennant` | フラッグ/ペナント |
| 4 | `bollinger-bands` | ボリンジャーバンド | `bollinger-bands` | ボリンジャーバンド |
| 5 | `macd` | MACD | `macd` | MACD |

- 判定の値の対応: `買い` → `buy`、`中立` → `neutral`、`売り` → `sell`、`判定不能` → `unknown`、`食い違い` → `conflict`、`失敗` → `unknown`。これ以外の値が来たら `unknown` にし、ログに警告を書く。
- **判定のラベルは `verdicts.csv` を正とする(2026-09-26 決定)。** `results.jsonl` の `verdict` は使わない。`results.jsonl` は根拠(シグナル・典拠・値)の表示にだけ使う。ラベルの決め方は一括分析の側にあるので、ポータルは CSV のとおりに出す(D2)。
  - 2026-09-25 の実物 977 銘柄を全件突き合わせて、2種類の食い違いを確認した。
  - **①「判定不能」が `results.jsonl` では `neutral` になる(14 か所)。** MACD 4・決算ブレイクアウト 4・フラッグ/ペナント 4(2手法で各2)・グランビル 2。いずれも上場して間もなく週足の本数が足りない銘柄(543A・581A・547A ほか)で、`phase_label` だけが `判定不能` になっている。`verdict` を使うと「データが足りない」が「判断した結果の中立」に見え、R5 に反する。
  - **②「食い違い」は `verdicts.csv` にしかない。** `verdicts.csv` の「フラッグ/ペナント(週足)」1列は、`results.jsonl` の `flag-pattern` と `pennant` の2手法を合成した値である(977 銘柄中 180 か所で、列の値と2手法の組み合わせが1対1に対応しない)。2手法が逆を向いた4件(8591 オリックス・9708 帝国ホテル・3038 神戸物産・186A アストロスケールHD)に `食い違い` が入る。この値は `results.jsonl` 側に存在しないので、合成をポータルで再現しない。
- 局面の列は、そのまま文字列で持つ。
- 知らない手法の列が増えたときは、読み飛ばしてログに書く(表の列は増やさない。2026-09-26 確定)。

**`results.jsonl` の読み方**
- 1行1銘柄の JSON。同じ銘柄が複数行あるので、**最後の行**を採る(要件 §5.3)。
- `status` が `ok` でない銘柄は、判定表から外し、「失敗した銘柄」に入れる(基本設計書 §5.4 (5))。理由は、その行にある失敗の説明(項目名は実物で**要確認**)。
- 根拠の API では、`results` の中の `MethodResult` を、手法ごとに次の形で返す。
  - `verdict`・`phase_label`・`timeframe`・`signals`(日付の新しい順に並べ替える)・`notes`。
  - 各シグナルの `basis` に「仮置き」の文字があれば `provisional: true` を付ける。画面はそれを見て、典拠の後ろに「(仮置き)」を出す(R4)。
  - 「判定と局面」の前提の文(例: 「週足・13週線・判定に使う範囲は直近8本」)は、`state` の値から作らず、手法ごとに決まった文を画面に持つ(2026-09-26 確定)。`state` から作れるかは**要確認**(§12.4)。作れると分かれば、次のスプリントで差し替える。
  - フラッグ/ペナントは、`flag-pattern` と `pennant` の2つの結果を、見出しを分けてそのまま並べる。

**失敗した銘柄**
- `report.md` の「分析できた ◯ / 失敗 ◯」の行と、`results.jsonl` の `status` の両方を見る。数が合わないときは、`results.jsonl` を正とし、ログに警告を書く。

### 7.2 来週の買い注文の候補(`readers/picks.py`)

**読むファイルと、どこから何を取るか**

| 画面の欄(基本設計書 §5.5) | 取る場所 |
|---|---|
| 注文の有効期間 | 取引カレンダー(基準日の翌営業日から、同じ週の最終営業日まで)。`picks_*.md` の「注文の有効期間」の行と食い違ったら、ログに警告を書き、md の方を出す |
| 決済のルール | `picks_*.md` の「決済」の行 |
| 前提を満たした銘柄と計画の数 | `picks_*.md` の「前提(…)を満たした銘柄 ◯、計画 ◯ 件」の行(正規表現で取る) |
| 選定基準 | `picks_*.md` の「選定基準: {…}」の辞書(`ast.literal_eval` で読む)。札の文言は §7.2 の下の表で作る |
| 候補のカード | `picks_*.csv`(1行1候補。約130列のうち下の表の列) |
| 同じ銘柄の指値の段 | `picks_*.md` の各候補の節の「同じ銘柄の指値の段」の表 |
| 参考: 上位10銘柄と落ちた理由 | `picks_*.md` の「参考: …」の節の表 |
| 検証の限界 | `picks_*.md` の「この数値の読み方(検証で分かっている限界)」の節(箇条書きと表) |

- **指値の段・参考・検証の限界は、Markdown の表から読む。** どの段を選ぶか、落ちた理由は何かは J-Quants 側のロジックなので、`plans_*.csv` から作り直さない(D2)。
  - そのため、`plans_<基準日>.csv` は**読まない**(2026-09-26 決定。要件定義書・基本設計書の読み元の表からも外した)。
- Markdown の読み方: `## ` の見出しで節に分け、節の中の最初の表(`|` で始まる行のかたまり)を、1行目を列名として読む。数字の `,` と `%` は外して数にする。
- 候補が0件の週: CSV の行が0で、md に候補の節がない。このとき `picks: []` を返し、画面は「今週は見送り」を出す(R5)。

**`picks_*.csv` から使う列**

| 列 | 画面 |
|---|---|
| `code`・`name`・`sector_name` | 見出し |
| `close` | 基準日の終値 |
| `entry` | 買いの指値。終値からの% = `entry ÷ close − 1` |
| `stop` | 損切り。指値からの% = `stop ÷ entry − 1` |
| `target` | 目標。指値からの% = `target ÷ entry − 1` |
| `rr` | リワード ÷ リスク |
| `confluence` と、md の「指値の根拠(重なる支持線 ◯ 本)」の行 | 重なる支持線の本数と名前(名前は md から取る) |
| `p_fill`・`p_target`・`p_stop`・`p_time` | 確率(推定値)の4つ |
| `ev_fill`・`ev_order` | 期待リターン |

- 市場の区分は CSV にないので、最新の銘柄一覧(§5.8)から付ける。
- 値の単位は **`p_*`・`ev_*` のどれも割合(0〜1)**(2026-09-26 確定)。md の表示と突き合わせて確認した(日本郵政 2026-09-25: `p_fill` 0.4995 → md「50.0%」、`ev_fill` 0.02388 → md「2.4%」、`ev_order` 0.01193 → md「1.2%」)。画面で100倍して % にする。

**選定基準の札の文言**(`criteria` の辞書のキー → 札)

| キー | 札 |
|---|---|
| `min_reward_pct`・`max_reward_pct` | 目標 +8〜12%(上限が 99 なら「目標 +◯%以上」、下限も 0 なら札にしない) |
| `min_rr`・`max_rr` | R:R 1.5〜2.0(上限が 99 なら「R:R 3以上」) |
| `chart_levels_only` | 目標・損切りはチャートの水準 |
| `limit_only` | 指値のみ |
| `min_confluence` | 支持線の重なり5本以上 |
| `min_p_fill` | 約定確率35%以上 |
| `max_risk_pct` | 損切りまで15%以内 |
| `min_risk_atrd` | 損切りまで日足の値動き(ATR)の2倍以上 |
| `exclude_disc_in_hold` | 保有中に決算が入りそうな銘柄は除く |
| `max_picks`・`one_per_sector` | 業種を分けて最大3銘柄 |

- 値は辞書から入れる(上の数字は 2026-09-25 の例)。2026-10-12 から J-Quants の選定は本書どおり(目標はチャートから・R:R 3以上・損切りは日足ATR の2倍以上)になり、札は「R:R 3以上」「目標・損切りはチャートの水準」「損切りまで日足の値動き(ATR)の2倍以上」などになる。上限の 99 は J-Quants の既定値で「上限なし」の意味。`-9.0` や `1.0` のように「効いていない」値のキー(`min_ev_order` など)は札にしない。表にないキーが来たら、`キー: 値` のまま札にする。

### 7.3 買い候補(`readers/candidates.py`)
- `candidates_dir/<YYYYMMDD>/candidates.csv`。BOM 付き UTF-8。
- 列の対応

| CSV の列 | API の項目 |
|---|---|
| `コード` / `銘柄名` / `業種コード` / `時価総額(億円)` | `code` / `name` / `s33` / `market_cap_oku` |
| `手法` / `水準` / `成立した足` | `method` / `level` / `formed_on` |
| `想定の買値(基準日の終値)` | `entry` |
| `損切りの支持線` / `損切り価格` | `stop_line` / `stop` |
| `支持線の守った割合(%)` / `支持線に触れた回数` | `hold_pct` / `touches` |
| `リスク(%)` / `リワード(%)` / `リスクリワード` | `risk_pct` / `reward_pct` / `rr` |
| `詳細` | `detail`(空が多い。画面では出さない。2026-09-26 確定) |

- 手法の絞り込みの対応(`手法` の値 → ボタン): `グランビルの法則` → グランビル、`決算ブレイクアウト` → 決算ブレイクアウト後の押し目、`フラッグ`・`ペナント` → フラッグ・ペナントの上抜け、`ボリンジャーバンド` → ボリンジャーバンド。知らない値は「すべて」のときだけ出す。
- 並び順はリスクリワードの大きい順(基本設計書 §5.6)。順位はこの並びで1から振る。
- 同じ銘柄が複数の手法で出たときも、行をまとめない。

### 7.4 取引カレンダー(`readers/calendar.py`)
- 集計と同じく `jquants_raw/markets__calendar/` の、`to=` がいちばん新しいファイルを読む(同じなら範囲の長いもの)。
- 使うところ: 基準日の曜日、注文の有効期間(F1-5)、`expected_week_end`(§5.7)。
- カレンダーの `to=` が今日より前で、翌週の営業日が分からないときは、注文の有効期間を md の行から出す。

---

## 8. 画面(`web/`)

### 8.1 URL と画面の対応(SvelteKit のルート)

| URL | ファイル | 画面 |
|---|---|---|
| `/` | `routes/+page.svelte` | G-10 今週のまとめ(2026-11-29。それまでは `/market` へ移していた) |
| `/market` | `routes/market/+page.svelte` | G-11 |
| `/market/segments` | `routes/market/segments/+page.svelte` | G-12 |
| `/market/sectors` | `routes/market/sectors/+page.svelte` | G-13 |
| `/weekly/verdicts` | `routes/weekly/verdicts/+page.svelte` | G-21 |
| `/weekly/picks` | `routes/weekly/picks/+page.svelte` | G-22 |
| `/weekly/candidates` | `routes/weekly/candidates/+page.svelte` | G-23 |
| `/weekly/evaluation` | `routes/weekly/evaluation/+page.svelte` | G-24 |
| `/settings` | `routes/settings/+page.svelte` | G-30(2026-09-26 追加) |
| 上にない URL | `routes/+error.svelte` | G-90 |

- `adapter-static` の SPA の書き出し(`fallback: 'index.html'`)。サーバーは、ファイルに当たらない URL に `index.html` を返す(§5.1)。
- **URL のパラメータが画面の状態の元**(`period`・`scope`・`date`)。ボタンを押したら URL を書き換え(`goto(..., {replaceState: false, keepFocus: true, noScroll: true})`)、URL が変わったらデータを読み直す。これで、戻るボタンと画面の引き継ぎ(基本設計書 §3.1)が同じ仕組みで動く。
- URL に載せないもの(画面の中だけで持つ): 主体別の選んだ主体、判定表の絞り込み・ページ、根拠を開いた行。どれも画面を離れたら消える(基本設計書 §3.1)。
  - 株数の目安の資金も URL に載せず、保存もしない(2026-11-30 改め。§8.8)。
  - 選んだ主体は、G-12 の中で区分を切り替えても残す(同じ画面の中の状態なので残る)。

### 8.2 部品の一覧(`lib/components/`)

**2026-11-29 の作り直しで、画面の枠は次の部品になった。** 下の表は最初の設計の名前で、実際のファイル名とは一部違う。

| 部品 | 役目 |
|---|---|
| `routes/+layout.svelte` | 960px 以上は `Sidebar` と本文の2列。それより狭いと `TopBar`・本文・`TabBar`。`/api/status` を1回だけ読み、`lib/status.svelte.ts` の `shared` に置く |
| `Sidebar` | 左のメニュー。項目は `lib/nav.ts` の `NAV_GROUPS`。移るとき `period`・`date` を引き継ぐ(`navHref`)。下の端にデータの時点と設定 |
| `TopBar` / `TabBar` | スマホ・タブレットの上の帯(名前・設定・検索・時点)と、下に固定したタブバー(`TAB_BAR` の5つ) |
| `Finder` | 銘柄の検索(それまでのヘッダーから切り出した) |
| `WeeklyTabs` | 週次の見出し: ページ名・件数・基準日の ‹ 一覧 ›。推奨銘柄だけ G-22 ⇄ G-24 の切り替え |
| `HierarchyNav` / `PeriodPicker` | 市場概況の階層ナビと期間(どちらも丸い切り替えの形 `.seg`) |

- 書体 M PLUS Rounded 1c は `@fontsource/m-plus-rounded-1c`(400・700・800)を画面に同梱する。外部(Google Fonts)には取りに行かない。
- 共通の形は `lib/app.css` にまとめる: カード(角 18px・薄い影・枠なし)、`.chip`(絞り込みのチップ)、`.seg`(丸い切り替え)、`.page-head`(ページの見出しの段)、`.big`(大きな数字)。余白は 8 / 16 / 28px の3段。

| 部品 | 使う画面 | 役目 |
|---|---|---|
| `AppHeader` | 全画面 | サイト名、上部メニュー、銘柄検索、データの時点(`/api/status`) |
| `DataStamp` | `AppHeader` の中 | 2行の時点表示と「更新が遅れています」 |
| `SymbolSearch` | `AppHeader` の中 | 入力 → 250ms 待って `/api/search` → 候補(最大10件)。↑↓と Enter で選べる |
| `MarketNav` | G-11〜G-13 | 階層ナビと期間ボタン |
| `WeeklyNav` | G-21〜G-23 | 見出し、基準日の ◀・一覧・▶、タブ(件数付き) |
| `Disclaimer` | 全画面 | 注意書き。`variant="box"`(週次)/ `"footer"`(市場概況)と、画面ごとの一言 |
| `Card` | 全画面 | 読み込み中の灰色の形、失敗の表示と「再読み込み」(基本設計書 §4.10) |
| `StatCard` | G-11・G-12 | 大きな数字と補足 |
| `TopixTurnoverChart` | G-11 | §8.4 |
| `AllocationBar` | G-11 | 区分のシェアの横帯 |
| `InvestorFlow` | G-11・G-12 | 積み上げ棒 + TOPIX、主体の一覧(凡例)、すべて選ぶ・外す |
| `ValuationPanel` | G-11 | PER・EPS のカード、値動きの分解、2つのチャート |
| `IndicatorTile` | G-11 | 指標1つ分(数値と小さな線のチャート) |
| `SegmentPanel` | G-12 | 区分1つ分のパネル |
| `SectorHeatmap` | G-13 | 業種の表とヒートマップ |
| `VerdictFilters` / `VerdictTable` / `EvidenceRow` | G-21 | 絞り込み、判定表、根拠 |
| `VerdictBadge` | G-21 | 判定のラベル(色 + 文字) |
| `PickCard` / `RungTable` / `PositionSizer` / `Collapsible` | G-22 | 候補のカード、指値の段、株数の目安、開閉できる欄 |
| `CandidateTable` | G-23 | 買い候補の表 |
| `TradingViewLink` | 全画面 | §8.7 |

- 1つのカードのデータの読み込みに失敗しても、ほかのカードは出す。そのため、画面の API は1本でも、画面の側ではカードごとに `null` を見て、欠けたカードだけ失敗の表示にする(2026-09-26 確定)。G-11 の読み元は既存の出力・ポータルの集計・外部の指標に分かれているため、1つ欠けても他を出せる形にする(R5)。

### 8.3 画面ごとの API とカード

| 画面 | 呼ぶ API | 呼び直すとき |
|---|---|---|
| G-11 | `/api/market/japan?period` | 期間を変えたとき |
| G-12 | `/api/market/segments?period` | 期間を変えたとき。区分・主体の切り替えでは呼ばない(3区分分を最初に受け取る) |
| G-13 | `/api/market/sectors?period&scope` | 期間か対象を変えたとき |
| G-21 | `/api/weekly/dates`、`/api/weekly/{date}/verdicts`、根拠を開いたとき `/api/weekly/{date}/verdicts/{code}` | 基準日を変えたとき。絞り込みでは呼ばない |
| G-22 | `/api/weekly/dates`、`/api/weekly/{date}/picks` | 基準日を変えたとき |
| G-23 | `/api/weekly/dates`、`/api/weekly/{date}/candidates` | 基準日を変えたとき |
| G-10 | `/api/weekly/latest/picks`、`/api/market/japan?period=13w`、`/api/weekly/evaluation`、`/api/weekly/latest/verdicts`、`/api/weekly/latest/candidates` | 開いたときだけ。`tryGet` でカードごとに読み、1つ失敗しても他は出す |

- 取った応答は、画面の中で URL ごとに持っておく(同じ期間に戻ったときに呼び直さない)。ページを再読み込みしたら捨てる。

### 8.4 チャート(ECharts)

| チャート | 形 | 設定の要点 |
|---|---|---|
| TOPIX と売買代金(G-11 (3)) | 上下2つの `grid`、横軸を共有 | 上: 線 4本(終値・13・26・52週線)、凡例で線の表示を切り替え。下: 棒(週合計)+ 線(13週平均)。`tooltip.trigger='axis'` で基本設計書のとおりの項目を出す。営業日5日未満の週は、下の横軸の目盛りの下に ▲ を `markPoint` で描く |
| 主体別売買動向(G-11 (5)・G-12 (3)) | 積み上げ棒 + 線 | 棒は主体ごとの `series`、`stack` を正と負で分ける(`stack: 'pos'` / `'neg'`。値を正と負の2系列に分けて渡す)。TOPIX は左の軸、棒は右の軸。未公表の週は `markArea` で網かけし「未公表」。選んだ主体だけを `series` に入れ、右の軸の最小・最大は、選んだ主体の正の合計の最大と負の合計の最小から計算する |
| EPS・PER(G-11 (6)) | 線 2つを横に並べる | — |
| 指標(G-11 (7)) | 小さな線 | 軸の数字は最小限 |
| シェアの推移(G-12 (2)) | 線 + 点線 + 網かけ + 薄い棒 | 期間平均は `markLine`、直近の範囲は `markArea`、売買代金は第2の縦軸の薄い棒。縦軸は区分ごとに自動 |
| 業種のヒートマップ(G-13) | `heatmap` | 値を −30〜+30 に丸めて、`visualMap` の連続の色(青 `#2F6690` 〜 白 〜 赤 `#B5452B`)。行は業種(並べ替え済み)、列は週 |

- 色は `lib/theme.ts` に1か所でまとめる(基本設計書 §4.8)。値は**ハードコードしない**。
  - サーバーは `GET /api/theme` で `config.toml` の `[theme]` を返す。画面は起動時にそれを読み、CSS 変数(`--bg`・`--buy-fg` など)として `:root` に流し込む。
  - `localStorage` のキー `stockportal.theme` に端末の上書きがあれば、そちらを後から重ねる(設定画面 G-30)。
  - ECharts の色も、同じ CSS 変数から `getComputedStyle` で読む。チャートの中で16進数を直接書かない。
- スマホ(768px 未満)では、凡例を下に移し、横軸の目盛りを間引く。チャートの幅は親の幅に合わせ、`ResizeObserver` で描き直す。
- ヒートマップと判定表は、表の中だけ横に動かせるようにする(`overflow-x: auto` の枠で囲む)。

### 8.5 書式(`lib/format.ts`)
基本設計書 §4.9 を関数にする。どの画面も、数値はこの関数を通して出す。

| 関数 | 入力 | 出力の例 |
|---|---|---|
| `cho(yen, digits=1)` | 円 | `33.7兆円` |
| `choSigned(yen)` | 円 | `+1.52兆円`(小数2桁) |
| `oku(value)` | 億円 | `250,544` |
| `price(v, digits=0)` | 円・ポイント | `2,498`、`2,581.0` |
| `pct(v, {signed})` | % | `7.2%`、`+18%` |
| `pt(v)` | pt | `▲ +1.2pt` / `▼ −0.8pt` |
| `times(v, digits=2)` | 倍 | `1.11倍`、PER は `15.3倍` |
| `bp(v)` | bp | `+17bp` |
| `date(d, {weekday})` | `YYYY-MM-DD` | `2026-09-18(金)` |
| `weekRange(start, end)` | 2つの日付 | `09/14〜09/18` |

- 値が `null` のときは、どの関数も `—` を返す(0 と区別する)。
- 負の符号は `−`(U+2212)を使う(基本設計書の例に合わせる)。
- 丸めは四捨五入(`Math.round` を桁に合わせて使う。0.5 の扱いの違いは気にしない)。

### 8.6 判定表の絞り込みと並べ替え(画面の中で行う)

全行(約1,000行)を受け取り、条件が変わるたびに次を計算する。1秒以内(基本設計書 §9)は、この件数なら十分に間に合う。

1. **絞り込み**(すべて AND)
   - 買い判定の数: 行ごとに、5つの手法の判定が `buy` **または `conflict`** の数を数える(2026-09-26 決定。`conflict` はフラッグとペナントが逆を向いた状態で、片方は `buy` のため)。選んだ数以上の行を残す。2026-11-29 から、この数を各行に出す(`buyCount`。要件 R2 を改めた)。
   - 手法 + 判定 + 局面: 選んだ手法の判定と局面が、選んだものに一致する行を残す。局面の選択肢は、その基準日の全行から、選んだ手法の局面を集めて作る。
   - 市場・業種: 一致。
   - 時価総額: 下限以上・上限以下。
2. **並べ替え**(基本設計書 §5.4 (3))。2026-11-29 から2つから選ぶ(`SortMode`。既定 `'buys'`)
   - `'buys'`(買いの数が多い順): キー = `[−buyCount, …下の手法の判定の順のキー]`(`sortKeyFor`)。
   - `'methods'`(手法の判定の順。それまでの固定の並び):
   - 並べ替えのキー = `[rank(granville), rank(earnings-breakout), rank(flag-pennant), rank(bollinger-bands), rank(macd), −market_cap_oku]`。
   - `rank`: `buy`=0、`neutral`=1、`unknown`=2、`conflict`=2、`sell`=3(2026-09-26 確定)。
   - `conflict` は絞り込みでは `buy` として数えるが(上の 1)、並べ替えでは `unknown` と同じ位置に置く。絞り込みは「買いの証拠がいくつあるか」で行を拾う条件、並べ替えは「確かな買い」を上に並べるためのもので、役割が違う(基本設計書 §5.4 (3))。
   - キーは、基準日のデータを受け取ったときに1回だけ作っておき、絞り込みのたびには作らない。
3. **ページ送り**: 1ページ50行。条件が変わったら1ページ目に戻す。
4. **銘柄の検索から来たとき**(`/weekly/verdicts?code=8306`): 絞り込みを既定にし、その行があるページを開き、その行の根拠を開いて、その行までスクロールする。対象外の銘柄なら、表の上に「この銘柄は一括分析の対象外です…」と「TradingView で開く」を出す(基本設計書 §4.5)。
   - `code` のパラメータは、この用途のためにこの文書で足す(2026-09-26 確定)。

- 根拠を開いた行は同時に1行だけ。別の行を開いたら、前の行を閉じる。

### 8.7 TradingView へのリンク
- `https://jp.tradingview.com/chart/?symbol=TSE%3A<コード>`(2026-09-26 確定。実機で `TSE:8306`・`TSE:285A` を確認。基本設計書 §4.7)。
- コードは、5文字で末尾が `0` のとき、末尾を落とす(`287A0` → `287A`、`83060` → `8306`)。4文字のときはそのまま。
- `<a target="_blank" rel="noopener noreferrer">`。

### 8.8 株数の目安(G-22 (5))
- 入力は `inputmode="numeric"`。数字以外を消し、表示は3桁区切りにする。
- 計算は基本設計書 §6.10 のとおり。候補ごとに、その候補の指値と損切りで計算する。
- 資金は保存しない(2026-11-30 改め。基本設計書 §5.5 (5))。画面を開いたら `forgetCapital()` が、前の版で `localStorage` のキー `stockportal.capital` に保存した値を消す。URL にも載せない。

### 8.9 スマホの表示
- 切り替えの横幅は 768px(CSS の `@media (max-width: 767px)`。2026-09-26 確定)。
- 押せるものは高さ 44px 以上。
- G-21 の判定表は、1銘柄を2行(名前と買いの数 / 5つの丸)にする。局面は行を開いたときだけ出す(基本設計書 §4.2・§5.4 (3))。
- 960px 未満では下のタブバーを `position: fixed` で出す。本文の下に 96px の余白をとり、最後の行がタブバーに隠れないようにする。
- どの画面も、横幅 390px で横にはみ出す要素がないことを確かめる(2026-11-29。グリッドの列は `minmax(0, 1fr)` にし、長い英数字の文は `overflow-wrap: anywhere` で折り返す)。

---

## 9. 非機能の作り方

### 9.1 開ける範囲(家の外からは開けない)
3段で守る。

| 段 | やること |
|---|---|
| 1. 家のルーター | ポートの転送(ポートフォワード)をしない。家の外から Mac に届かない(前提。設定は変えない) |
| 2. 接続元の IP | ミドルウェアで、接続元が次のどれかでなければ 403 を返し、本文を返さない: `127.0.0.1`・`::1`・`10.0.0.0/8`・`172.16.0.0/12`・`192.168.0.0/16`・`fe80::/10`・`fd00::/8` |
| 3. `Host` ヘッダー | `allowed_hosts`(設定)と、Mac の今の LAN の IP アドレスのどれでもなければ 403。悪意のあるウェブサイトから、DNS リバインディングでこのポータルを読まれるのを防ぐ |

- ほかにも次を守る。
  - API は `GET` だけ。例外は買いシミュレーションの `/api/sim/*` の `POST`・`PATCH`(2026-12-03。§14.4)。書き込みは送り元(`Origin`)を確かめる。
  - CORS のヘッダーは付けない(ほかのサイトの画面から API を読めないようにする)。
  - macOS のファイアウォールで、Python の受信を許可する(初回に確認が出る)。

### 9.2 秘密情報
- API キーは、集計のバッチだけが読む。サーバーの API は、キーも、キーのファイルのパスも返さない(要件 §7)。
- キーのファイルはリポジトリの外(`/Users/yone/J-Quants/.env`、`/Users/yone/StockPortal/.env`)。`.gitignore` に `.env` を入れておく。

### 9.3 表示の速さ(3秒以内。2026-09-26 確定)
- 市場概況: 集計の結果をメモリに持ち、期間の計算は数十ミリ秒で済む見込み。
- 判定表: 約1,000行の JSON を gzip で返す(約60KB)。
- `results.jsonl` は索引を作るまでに数秒かかるので、サーバーの起動時と、新しい基準日を見つけたときに、裏で作っておく。

### 9.4 可用性
- サーバーは launchd の `KeepAlive` で、落ちたら起動し直す。
- データの更新の失敗は、実行状況の記録(§4.6)と「更新が遅れています」(§5.7)で分かる。

---

## 10. 動かし方

### 10.1 launchd(`deploy/launchd/`)

| ラベル | 起動 | 動かすもの | ログ |
|---|---|---|---|
| `com.yone.stockportal.server` | ログイン時(`RunAtLoad`)、落ちたら再起動(`KeepAlive`) | `uvicorn stockportal.app:app --host 0.0.0.0 --port 8765` | `logs/server.log` |
| `com.yone.stockportal.weekly` | 土曜 3:00(`StartCalendarInterval`) | `caffeinate -i -m -s python -m stockportal.batch.weekly` | `logs/weekly/<基準日>_<手順>.log` |

- どちらも `WorkingDirectory` は `/Users/yone/StockPortal/app/server`、環境変数 `STOCKPORTAL_CONFIG=/Users/yone/StockPortal/config.toml`。
- 既存の `com.yone.technicalanalysis.screen` には触れない。

#### 土曜の処理中にスリープさせない(2026-09-26 決定)

実測で、土曜の一括分析が Mac のスリープで大きく遅れる回があった。

| 実行日(土曜) | 開始 | 終了 | 壁時計 | 処理の内部経過 |
|---|---|---|---|---|
| 2026-09-19 | 03:13:04 | 12:16:07 | **9時間03分** | 37.8分 |
| 2026-09-26 | 03:00:05 | 03:38:02 | 38分 | 37.9分 |

処理そのものは約38分で、9時間かかった回は実行中に繰り返しスリープしていた(`pmset -g log` に `Entering Sleep state due to 'Clamshell Sleep' ... Using Batt` が記録されている)。省電力設定はバッテリーが `sleep 1`(1分でスリープ)、AC が `sleep 0`。既存の plist にスリープ対策はない。

対策は3つを重ねる。

| # | 対策 | 効く条件 |
|---|---|---|
| 1 | 週次の後続の処理を **`caffeinate -i -m -s`** で包んで起動する | `-i`(アイドルスリープ)と `-m`(ディスク)はバッテリーでも有効。`-s` は AC 電源のときだけ有効(`man caffeinate`) |
| 2 | **`sudo pmset repeat wakeorpoweron S 02:55:00`** を設定する(§10.3 の手順0) | 常に有効。土曜 3:00 に起きている状態を作る |
| 3 | **土曜の夜は AC 電源につないでおく**(運用の前提) | AC は `sleep 0` なので、蓋を閉じてもスリープしない |

- 1 の `caffeinate` は**既存の一括分析も守る**。後続の処理は 3:00 に起動して一括分析の完了を待つので、待っている間もアサーションを保持し続け、同時に動いている一括分析もスリープに巻き込まれない。既存のコードには手を入れずに済む(D1)。
- **蓋を閉じてバッテリーで放置した週は、コードでは防げない**(Clamshell Sleep は `caffeinate` では止まらない)。そのため 3 を運用の前提として置く。つないでいなかった週は、画面の「更新が遅れています」(§5.7)で気づける。
- 普段の使い方に影響する設定(`pmset -b disablesleep 1` など)は入れない。

### 10.2 ログ
- 置き場所: `/Users/yone/StockPortal/logs/`。
- サーバー: 1行1件、`時刻 レベル 内容`。アクセスは、パス・状態コード・時間だけを書く。
- バッチ: 手順ごとのファイル。先頭に開始の時刻と、呼んだコマンド、最後に終了コードを書く。
- 古いログは、26週より前のものを週次の後続の処理の最後に消す(2026-09-26 確定)。既存のログの量は TechnicalAnalysis 24KB・J-Quants 100KB(2026-09-26 実測)で、26週分でも数MBに収まる。

### 10.3 入れ方(`deploy/install.sh`)
0. **初回だけ**、次の2つを先に済ませる。
   - `curl -LsSf https://astral.sh/uv/install.sh | sh` と `uv python install 3.12`(§2.1)。`brew install uv` は使わない(bottle が無くソースからビルドになる)。
   - `sudo pmset repeat wakeorpoweron S 02:55:00`(2026-09-26 決定)。土曜 3:00 に Mac が起きている状態を作る。`pmset -g sched` で予約を確かめる。
     - **引数の書式に注意(2026-09-26 修正)。** 曜日は `MTWRFSU` の**1文字ずつの部分集合**(M=月・T=火・W=水・R=木・F=金・**S=土**・U=日)、時刻は `HH:mm:ss`。`SAT 02:55` と書くと `Error: badly formatted repeating power event` になる(実際に踏んだ)。`man pmset` の「SCHEDULED EVENT ARGUMENTS」のとおり。
     - 繰り返しの予約は「入れる側」と「切る側」で1組だけ持てる。すでに別の予約があると置き換わるので、`pmset -g sched` で先に確かめる。
   - `sudo scutil --set LocalHostName stockportal`(2026-09-26 決定)。スマホから `http://stockportal.local:8765` で開けるようにする。既定の `LocalHostName` は macOS が自動で採番するため(2026-09-26 時点は `yone-3`)、ネットワーク環境によって変わる。明示的に設定して固定する。設定後、`scutil --get LocalHostName` が `stockportal` を返すことと、`ping stockportal.local` が通ることを確かめる。
1. リポジトリの `main` を `/Users/yone/StockPortal/app/` に書き出す(`git archive`)。作業中のブランチの変更が、動いているポータルに混ざらないようにするため。
   - **書き出す版は `origin/main`(2026-09-27 修正)。** ローカルの `main` は古いことがある。実際に、ローカル `main` が初期コミットのままの環境で `git archive main` を実行し、`README.md` だけが書き出されて `uv sync` の段で止まった。
   - 書き出す前に ref の中身を確かめ(`server/pyproject.toml` があるか)、無ければそこで止める。書き出したあとにも `server/pyproject.toml`・`web/package.json`・`config/config.example.toml` の3つを確かめる。
   - **`install.sh` は zsh なので、`${REF}:server/…` の波括弧が必須(2026-09-27 に踏んだ)。** `"$REF:server/pyproject.toml"` と書くと、zsh が `$REF` に続く `:s` を**置換修飾子**として解釈する。区切り文字が `e` と見なされ、引数が `origin/mainct.toml` に化けて確認が必ず失敗した。変数のあとに `:` が続く箇所は、すべて波括弧で囲む。
   - 別の版を入れたいときは第2引数で渡す(`deploy/install.sh "$PWD" develop`)。
2. `config.toml` がなければ、見本をコピーする。
3. `app.new/` を `app/` に**入れ替える**。
4. 入れ替えた**あと**に、`app/server` で `uv sync`、`app/web` で `npm ci && npm run build`。
   - **仮想環境は、動かす場所で作る(2026-09-27 修正)。** `uv sync` が作るコンソールスクリプト(`uvicorn` など)は、shebang に仮想環境の**絶対パス**を焼き込む。`app.new/server` で作ってから `app/` に移すと、`bad interpreter: …/app.new/server/.venv/bin/python` で起動しなくなる(実際に踏んだ)。`pyvenv.cfg` も同じく絶対パスを持つ。
   - そのため、入れ替えを先に済ませてから仮想環境と画面を作る。入れ替えの前に失敗したときは、動いている版がそのまま残る。
5. plist を `~/Library/LaunchAgents/` に置き、`launchctl bootstrap` で読み込む。すでにあれば入れ替える。
   - **`bootout` のあとは、消えるのを待ってから `bootstrap` する(2026-09-27 修正)。** 続けて実行すると `Bootstrap failed: 5: Input/output error` になる(実際に踏んだ)。`launchctl print` で消えたことを確かめ(最大10秒)、それでも失敗したら数回やり直す。登録できなければそこで止める。
6. 初回だけ、`python -m stockportal.batch.aggregate --rebuild` を動かす。
7. **`/api/health` が 200 を返すまで確かめる(最大20秒)。返らなければ失敗として終わる。**
   - **ここを確かめないと、壊れていても「入れ終わりました」と出てしまう(2026-09-27 に踏んだ)。** 上の shebang の不具合のとき、スクリプトは終了コード 0 で終わったがサーバーは起動していなかった。

---

## 11. テスト

| 種類 | 対象 | やり方 |
|---|---|---|
| 読み込み | `readers/` | 2026-09-25 の実物から、10銘柄分を切り出した小さなファイルを `tests/fixtures/` に置く。列の順番が違うもの、同じ銘柄が複数行ある `results.jsonl`、`_trial` のフォルダ、0件の `picks_*.md` も用意する |
| 集計 | `batch/aggregate/` | 3週・5銘柄ほどの作ったデータで、週の区切り(祝日・半日立会)、区分・業種の振り分け、17:00ルール(17:00ちょうど・17:01の開示)、赤字予想の除外、本決算での予想の切り替えを確かめる |
| 計算 | `calc/` | 基本設計書 §6 の式ごとに、手で計算した値と比べる。`null` を含む期間も確かめる |
| API | `api/` | FastAPI の `TestClient` で、正しいパラメータ、不正なパラメータ(既定値になる)、ないデータ(404)、家の外の IP(403)、知らない `Host`(403) |
| 表示の約束 | API の応答 | 判定表の応答に、合計点・総合判定・買い判定の数の項目がないこと(R1・R2) |
| 画面の計算 | `lib/format.ts`、判定表の絞り込み・並べ替え | Vitest |
| 通しの確認 | 全体 | 実物の 2026-09-25 のデータで動かし、G-11〜G-23 を Mac とスマホ(375px)で開く。数値は、既存の md(`report.md`、`picks_*.md`)と突き合わせる |
| 集計の水準 | EPS・PER | JPX の規模別・業種別 PER と突き合わせる(§6.6) |
| 買いシミュレーション | §14 | §14.9 |

---

## 12. 基本設計書との対応と、この文書で決めたこと

### 12.1 基本設計書の反映先

| 基本設計書 | この文書 |
|---|---|
| §2 画面一覧、§3 画面の移り方 | §8.1 |
| §3.1 画面をまたいで引き継ぐもの | §8.1 |
| §4.3 データの時点の表示 | §5.7 |
| §4.4 期間 | §5.6 |
| §4.5 銘柄の検索 | §5.8、§8.6 の 4 |
| §4.7 TradingView へのリンク | §8.7 |
| §4.8 色、§4.9 書式 | §8.4、§8.5 |
| §4.10 データが足りないとき | §5.6、§5.9、§8.2 |
| §5.1〜§5.3 市場概況の画面 | §5.3、§6、§8.3、§8.4 |
| §5.4 判定表 | §5.4、§7.1、§8.6 |
| §5.5 来週の買い注文の候補 | §7.2、§8.8 |
| §5.6 買い候補 | §7.3 |
| §6 計算方法 | §5.6(期間に依存するもの)、§6(週ごとの値) |
| §7 更新のタイミングと読み元 | §4、§6.1、§7 |
| §8 エラーと例外 | §5.9、§9.1 |
| §9 非機能 | §9 |

### 12.2 この文書で新しく決めた値(2026-09-26 にすべて確定。下の一覧の番号は §12.4 の解消状況と対応する)
1. 技術スタック(§2): FastAPI・SvelteKit・ECharts・ファイル保存・ポータル専用の Python 環境。
2. ポート 8765、設定ファイルの置き場所と項目(§3.3)。
3. 動かす版をリポジトリの `main` から `/Users/yone/StockPortal/app/` に書き出す(§10.3)。
4. 週次の後続の処理: 基準日を `--as-of` で渡す、二重起動を防ぐ、手順ごとの時間の上限、実行状況の記録の形(§4)。
5. 一括分析が3時間でそろわないときは、手順1・2を飛ばし、手順3だけ動かす(§4.1)。
6. 市場概況の集計: 出力のファイルの形(§6.9)、差分の計算で最後の4週を作り直す(§6.2)、旧区分を新区分に読み替えずに別に保存する(§6.4)。
7. 指標の週の値が最終営業日にないときは、その週の中でいちばん新しい日の値を使う(§6.8)。
8. API の一覧と応答の形(§5)。数値は丸めずに返し、書式は画面で行う。
9. ~~主体別の要約は、主体を外しても変えない(§5.3)~~ → **2026-09-26 確定**。
10. 判定表: 全行を1回で返し、画面の中で絞り込む。`失敗` は判定不能と同じ扱い。`status` が `ok` でない銘柄は表から外す(§7.1、§8.6)。
11. 検索から判定表を開くときの URL `?code=`(§8.6)。
12. 根拠の「前提」の文は、手法ごとに決まった文を画面に持つ(§7.1)。
13. ログを26週で消す(§10.2)。

### 12.3 実物を見て上流の文書を直したところ(2026-09-26 決定・反映済み)
実物のファイルを確認して、要件定義書・基本設計書の記述と食い違っていた3点を、次のように決めて上流にも反映した。

| # | 内容 | 決定 | 反映先 |
|---|---|---|---|
| 1 | `plans_<基準日>.csv`(全計画。8.8MB・7,736行)を読むか | **読まない。** 指値の段・参考の上位10銘柄・検証の限界は `picks_<基準日>.md` の表から読む。全計画から段を選び直すと J-Quants 側の選定ロジックの複製になる(D2)し、結果は `.md` の表と同じになる | 要件定義書 F2-2・§5.2 の読み元の表、基本設計書 §7.2、本書 §7.2 |
| 2 | 決算短信の翌期の予想の項目名 | **`NxFNp`**(小文字の p)。キャッシュの実物で確認済み(`fins__summary` の項目に `NxFNp`・`NxFNp2Q` があり、`NxFNP` は存在しない) | 要件定義書 F1-8、本書 §6.6 |
| 3 | 判定のラベルの正本 | **`verdicts.csv` を正とする。** `results.jsonl` の `verdict` は使わず、根拠の表示にだけ使う。977銘柄の全件突き合わせで、`判定不能` が `neutral` になる 14 か所と、`verdicts.csv` にしかない `食い違い`(フラッグ/ペナントの2手法の合成)を確認した | 本書 §7.1 |

### 12.4 未決・要確認(実装の前か、実装の最初に確かめる)

**未決(基本設計書 §10.4 から、作り方に関わるもの)**
1. ~~技術スタック(要件 §9-1)~~ → **2026-09-26 確定**(§2)。
2. ~~売買代金の集計範囲(ETF・REIT などを含めるか)~~ → **2026-09-26 確定**。ETF・REIT(`0109`)と TOKYO PRO MARKET(`0105`)は外す。東証公表値には一致させない(§6.4)。設定で切り替えられるようにはしておく。
3. 2022年4月より前の区分の並べ方。旧区分は別に保存しておく(§6.4)。

**要確認(実物を見て決める)**
1. ~~投資部門別情報の API の項目名、`Section` の値、履歴の長さ、`PubDate` の曜日と時刻~~ → **2026-09-27 確認済み・実装済み**(§6.7)。金額は千円単位、`Section` は8種類、履歴は 2016-09-20 から、`PubDate` は木曜が83%、公表の遅れは6日が最多。
2. ~~決算短信の `DocType` の値ごとの `FNP`・`NxFNp` の入り方~~ → **2026-09-26 確認済み**(§6.6。`FYFinancialStatements_*` は `NxFNp`、四半期と予想の修正は `FNP`、配当だけの修正はどちらも空)。
3. ~~`MktCap` の単位~~ → **2026-09-26 確定: 百万円**(§6.6)。
4. ドル円の取得元(§6.8)。**日本銀行に直接取得できる CSV は無いと分かった**(2026-09-27 調査)。取得元を決め直す必要がある。
5. 財務省 CSV の利用条件と更新の時刻(§6.8。**CSV 自体は 2026-09-27 に取得できた**)、EIA の公表の遅れ(API キーの取得が先)。
6. ~~`picks_*.csv` の `p_*`・`ev_*` の単位~~ → **2026-09-26 確定: どれも割合(0〜1)**(§7.2)。画面で100倍して % にする。
7. `results.jsonl` で `status` が `ok` でないときの、失敗の理由の項目名(§7.1)。
8. 旧区分(東証1部・2部・マザーズ・JASDAQ)の `Mkt` のコードの一覧(§6.4)。

## 13. クラウド版(Cloudflare Pages。2026-10-19 追加。要件定義書 §6.2 案A')

家の外から本人だけが見られるように、Mac で画面用の JSON を作って Cloudflare Pages に載せる。画面(`web/`)は作り直さない。呼ぶ URL も応答の形も、Mac のポータルと同じにする。

```
[Mac] 週次の後続の処理 … candidates → weekly_picks → aggregate → evaluate → publish(§13.2)
[Cloudflare Access] 本人のメールアドレスにワンタイムコード。通らなければ何も見えない
[Cloudflare Pages]  site/         … web/build + cloud/public(_headers・robots.txt)+ _data/(書き出した JSON)
                    functions/    … /api/* を受け、URL を _data のファイルに対応させる(§13.4)
```

### 13.1 設定と鍵
- `config.toml` の `[cloud]`:
  - `enabled`: false のときは送り出さない。週次の処理の `publish` は `skipped` になる。
  - `project`: Pages のプロジェクト名。URL は `https://<project>.pages.dev` だが、名前が使われていると末尾が付く(2026-10-19 は `stockportal` → `https://stockportal-3i5.pages.dev`)。
  - `access_team`: Access のチーム名。
  - `access_aud`: Access のアプリの AUD タグ。
  - `env_file`: 既定は `/Users/yone/StockPortal/.env`。
- `.env` に `CLOUDFLARE_API_TOKEN`(権限: Account › Cloudflare Pages › Edit)と `CLOUDFLARE_ACCOUNT_ID` を置く。リポジトリには入れない。
- Access のチームと AUD は秘密ではないので、Functions には `wrangler.toml` の `[vars]` で渡す。

### 13.2 書き出し(`stockportal.batch.publish`)
`python -m stockportal.batch.publish --as-of YYYY-MM-DD [--no-deploy] [--out DIR]`。

- アプリを `httpx.ASGITransport` でプロセスの中から呼び、応答をそのまま `portal_data/cloud/_data/` に書く。接続元は 127.0.0.1 として、§9.1 の制限を通す。
- 404 などの応答も本文ごと書き、状態は `errors.json` に残す。

| ファイル | もとの URL |
|---|---|
| `theme.json` | `/api/theme` |
| `market/{japan,segments}.{13w,26w,52w}.json` | `/api/market/japan?period=…` など |
| `market/sectors.{period}.{scope}.json` | `/api/market/sectors?period=…&scope=…`(3 × 4 通り) |
| `weekly/dates.json`・`weekly/evaluation.json` | `/api/weekly/dates`・`/api/weekly/evaluation` |
| `weekly/{date}/{verdicts,picks,candidates}.json` | 基準日ごと(`dates` の全部) |
| `weekly/{date}/detail/{コードの先頭2文字}.json` | `/api/weekly/{date}/verdicts/{code}` を `{code: 応答}` にまとめたもの |
| `search.json` | 検索の材料。銘柄一覧(`_load_master` と同じ行)と、最新の基準日の対象銘柄 |
| `status_base.json` | `/api/status` のうち時刻で変わらない部分と、週の最終営業日の一覧(§13.5) |

- 根拠を先頭2文字で分けるのは、ファイルの数と大きさの釣り合いのため。1週あたり約90個、1つ約200KB(最大約600KB)になる。
  - 1銘柄ずつにすると、Pages の上限(2万ファイル)に約20週で届く。
  - 先頭1文字だと1つ約2MB になり、無料プランの CPU 時間(1回 10ms)を超えるおそれがある。
- 2026-10-19 時点(20週)で約1,800ファイル、約275MB、書き出しは約40秒。週を重ねると1週あたり約90ファイル増えるので、上限には約200週で届く。届く前に、古い週の根拠を外すなどを決める。

### 13.3 送り出し
- `portal_data/cloud/project/` に `wrangler.toml`・`functions/`・`lib/`・`site/` をそろえ、`cloud/node_modules/.bin/wrangler pages deploy --branch main` を動かす。
  - wrangler は、変わっていないファイルを送らない。そのため、毎週送るのは新しい週の分だけになる。
  - wrangler は `#!/usr/bin/env node` で動く。launchd の PATH には nvm の node が無いので、`install.sh` が週次のジョブの plist に `PATH`(node の場所 + `/usr/bin:/bin:/usr/sbin:/sbin`)を書き込む。node の版を上げたら `install.sh` を動かし直す。
- 成功したら `status/publish_<基準日>.json` を書く。週次の処理は、この印で成否を見る(§4.4)。
- `deploy/install.sh` は、`[cloud] enabled` なら、入れ終わったあとに最新の基準日で一度送る(画面の変更をクラウドにも反映するため)。

### 13.4 Pages Functions(`cloud/functions/api/[[path]].js`・`cloud/lib/portal.js`)
- 受け付けるのは GET と HEAD だけ。応答には `X-Robots-Tag: noindex` と `Cache-Control: private, no-store` を付ける。
- **Access の証明を、自分でも確かめる。** `Cf-Access-Jwt-Assertion` を、チームの公開鍵(`https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`。1時間覚える)で RS256 として検証する。あわせて `aud`・`iss`・`exp` も確かめる。
  - チームか AUD が設定されていないとき、または検証に失敗したときは 403 を返す。Access の設定を誤っても、中身が見えないようにするため。
  - 手元の `wrangler pages dev` だけは、`ACCESS_DEV_BYPASS=1` かつ localhost のときに外せる。
- 振り分け: `period`・`scope` は §5.2 と同じ許可リストで直す。`latest` と知らない基準日は `resolve_date` と同じ扱いにする(`no_such_date` と `latest`)。それ以外は `_data` のファイルを `env.ASSETS.fetch` で返す。
  - Pages は、無いファイルに SPA の `index.html` を返す。そのため、`content-type` が JSON でなければ「無い」とみなす。
- 検索は `api/search.py` を移植した。NFKC・大文字、4〜5文字の英数字ならコードの前方一致を先に、名前は出てくる位置の順、最大10件。

### 13.5 「更新が遅れています」(`/api/status`)
- クラウドでは、時刻だけがその場で変わる。`status_base.json` の週の最終営業日の一覧と今の時刻(日本時間)から、`expected_week_end` と `delayed` をその場で計算する。判定は §5.7 と同じ。
- 週の一覧は、キャッシュの取引カレンダーに、J-Quants から取った約400日先までの分を足して作る。取れなければ、先の週は金曜を最終営業日とみなす。
- Mac が止まって送り出しが来なければ、土曜 12:00 を過ぎた時点で「遅れ」と出る。

### 13.6 確かめたこと(2026-10-19)
- 実データで書き出した `_data` を `wrangler pages dev` で動かし、148 の URL の応答を Mac の API(8765)と比べた。全部一致した。比べたのは次のとおり。
  - 市場概況: 期間と区分の全部の組み合わせ(不正な値を含む)
  - 全基準日の判定表・推奨銘柄・テクニカルスクリーニング
  - 根拠: 4つの基準日 × 8銘柄と、無いコード
  - 検索: 13語
  - 知らない URL
- `cloud/test/portal.test.js`(`npm test`): 振り分け・基準日・根拠の取り出し・検索・遅れの判定・Access の検証(正しい証明・期限切れ・別の AUD・別のチーム・改ざん・HS256)。

### 13.7 Cloudflare 側の設定(2026-10-19)
- Pages のプロジェクトは `stockportal`。URL は `https://stockportal-3i5.pages.dev`。
- Access: Pages の「Enable access policy」でアプリを作り、本番の `stockportal-3i5.pages.dev` を足した。
  - プレビュー用の `*.stockportal-3i5.pages.dev` も守る。
  - ポリシーは Allow・本人のメールアドレス1つ。ログインは One-time PIN。
  - チームは `holy-rain-16aa`。AUD は `config.toml` の `[cloud]` に置いた。
- 確かめたこと: ログインしていないときは、どの URL もログイン画面に移る(302)。
  - 確かめた URL: トップ、`/api/*`、`/_data/*`、`robots.txt`、デプロイごとの URL
  - 偽の `Cf-Access-Jwt-Assertion` を付けても同じだった。

---

## 14. 買いシミュレーション(2026-12-03 追加。基本設計書 G-25・§5.11・§6.11・§7.3)

### 14.1 全体の作り
```
[ブラウザ(Mac・家のスマホ)] → [Mac のポータル 8765] ─┐ /api/sim/* をそのまま取り次ぐ(§14.4)
                                                      │ Access のサービストークンを付ける
[ブラウザ(外出先のスマホ)] → [Cloudflare Access] ────┤
                                                      ▼
                         [Pages Functions /api/sim/*](§14.3・§14.5)… 入力のチェック・記録した時点の判定の取り出し・既定の期間
                                                      ▼ バインド SIM_DB
                         [Cloudflare D1 stockportal-sim](§14.2)… 記録の正本
                                                      ▲
[Mac 土曜のバッチ 手順5 sim](§14.6)… GET /api/sim/export で取り、日足で判定し、POST /api/sim/results で書き戻す。サービストークンで呼ぶ
```
- **D1 に読み書きするのは Pages Functions だけ**にする。Mac のポータルも土曜のバッチも、D1 には直接つながず、Functions を呼ぶ。
  - 入力のチェック・記録した時点の判定の取り出し・既定の期間を、1か所(`cloud/lib/sim.js`)だけで作れる。Python と JavaScript で同じ処理を二重に持たない。
  - Mac に置く鍵は、このアプリだけを通れる Access のサービストークンで済む。D1 を操作できる Cloudflare の API トークンを、ポータルの動いている間ずっと使うことはない。
- そのため、**Mac のポータルで記録するにも、Mac がインターネットにつながっている必要がある**(基本設計書 §8)。
- 記録した時点の判定・終値・営業日は、Functions が `_data/`(土曜に Mac が書き出した JSON。§13.2)から読む。Mac とクラウドで同じものを見る。
- 時刻はすべて Functions の時計で決め、日本時間(`+09:00`)の ISO 8601 で持つ。

### 14.2 D1 の表(`cloud/migrations/0001_sim.sql`)
データベース名は `stockportal-sim`。Pages の `wrangler.toml` に `[[d1_databases]]`(binding `SIM_DB`)と `migrations_dir = "migrations"` を足す。

```sql
-- 記録(1注文1行)
CREATE TABLE sim_orders (
  id          TEXT PRIMARY KEY,           -- crypto.randomUUID()
  code        TEXT NOT NULL,              -- 4〜5文字
  name        TEXT NOT NULL,
  base_date   TEXT NOT NULL,              -- 判定表の基準日 YYYY-MM-DD
  created_at  TEXT NOT NULL,              -- 記録した日時
  updated_at  TEXT NOT NULL,
  canceled_at TEXT,                       -- 取り消した日時。NULL なら有効
  version     INTEGER NOT NULL DEFAULT 1, -- 直すたびに1増やす(§14.5 ほかの端末との食い違い)
  entry       REAL NOT NULL,
  stop        REAL NOT NULL,
  target      REAL NOT NULL,
  order_start TEXT NOT NULL,
  order_end   TEXT NOT NULL,
  hold_days   INTEGER NOT NULL,
  shares      INTEGER NOT NULL,
  basis_note  TEXT NOT NULL DEFAULT '',
  reason_note TEXT NOT NULL DEFAULT '',
  edited_after_start INTEGER NOT NULL DEFAULT 0, -- 注文が始まったあとに値段などを直したら 1
  snapshot    TEXT NOT NULL               -- 記録した時点の判定(JSON。下)。あとから変えない
);
CREATE INDEX sim_orders_created ON sim_orders (created_at);

-- 直した履歴(記録・直す・取り消す・元に戻す)
CREATE TABLE sim_history (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES sim_orders (id),
  at       TEXT NOT NULL,
  action   TEXT NOT NULL CHECK (action IN ('create', 'edit', 'cancel', 'restore')),
  changes  TEXT NOT NULL,                 -- {"stop": [3900, 3920]}。create は入力した値の全部
  via      TEXT NOT NULL                  -- 'mac' / 'cloud'(どちらから押したか)
);
CREATE INDEX sim_history_order ON sim_history (order_id);

-- 結果(土曜のバッチが毎回すべて書き直す)
CREATE TABLE sim_results (
  order_id      TEXT PRIMARY KEY REFERENCES sim_orders (id),
  order_version INTEGER NOT NULL,         -- 判定に使った記録の version
  status        TEXT NOT NULL,            -- ordering / unfilled / holding / win / lose / unknown(§6.11 と同じ)
  reason        TEXT,                     -- target / stop / time
  fill_date TEXT, fill_price REAL, exit_date TEXT, exit_price REAL,
  ret REAL, days_held INTEGER, last_date TEXT, last_close REAL, note TEXT
);

-- 判定の時点など
CREATE TABLE sim_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);  -- judged_at, judged_as_of
```

- 計算した値(R:R・リスク%・損失の見込み額など)は持たない。表示のたびに計算する(基本設計書 §6.11)。
- `snapshot` の形(基本設計書 §5.11 (4)):
```json
{"close": 3384, "market": "prime", "s33": "3700", "sector_name": "輸送用機器", "market_cap_oku": 493894,
 "buy_count": 3,
 "methods": {"granville": {"verdict": "buy", "phase": "買い③(移動平均線に沿った上昇継続)",
                           "basis": {"name": "買い③(移動平均線に沿った上昇継続)", "date": "2026-11-06"}},
             "earnings-breakout": {"verdict": "unknown", "phase": null, "basis": null}}}
```
- 結果の `order_version` が記録の `version` より古いときは、直したあとまだ判定していない。画面は状態を「判定待ち」と出し、結果の数字は出さない(§14.7)。
- D1 には Time Travel(過去のある時点に戻す仕組み)があり、無料プランでは7日前まで戻せる。それより前は Mac のバックアップ(§14.6)から戻す。

### 14.3 API(`/api/sim/*`。Mac でもクラウドでも同じ URL・同じ形)
| API | 呼べる人 | 中身 |
|---|---|---|
| `GET /api/sim/new?code=7203` | 本人 | 入力の枠を開くときに呼ぶ。最新の基準日、その銘柄の `snapshot`、既定の期間(`order_start`・`order_end`)、開始日の下限(`min_start`)、`hold_days` の既定 20。最新の基準日の判定表に無い銘柄は 404 `not_in_latest` |
| `GET /api/sim/orders` | 本人 | 全部の記録(取り消しも含む。新しい順)。1件ごとに `result`(無ければ `null`)と `history`。あわせて `judged_at`・`judged_as_of` |
| `POST /api/sim/orders` | 本人 | 記録する。本文は `code`・`base_date`・`entry`・`stop`・`target`・`order_start`・`order_end`・`hold_days`・`shares`・`basis_note`・`reason_note`。201 で記録を返す |
| `PATCH /api/sim/orders/{id}` | 本人 | 直す。本文は `version` と、直す欄だけ。`code`・`base_date`・`snapshot` は直せない |
| `POST /api/sim/orders/{id}/cancel` | 本人 | 取り消す。本文は `version` |
| `POST /api/sim/orders/{id}/restore` | 本人 | 元に戻す。本文は `version` |
| `GET /api/sim/export` | バッチだけ | 4つの表の全部の行(判定とバックアップに使う) |
| `POST /api/sim/results` | バッチだけ | 本文は `judged_at`・`as_of`・`results`(全件)。`sim_results` を入れ替え、`sim_meta` を書く |

- 「本人」は、Access を通ったメールアドレスの利用者か、Mac のサービストークン(Mac のポータルが取り次いだもの)。「バッチだけ」は、サービストークンだけ(§14.5)。
- 集計(約定率・勝ち負け・平均リターンなど)は返さない。画面が `orders` から数える(§14.7)。件数が少ないので、画面で数えても速さは変わらない。
- エラーの応答(基本設計書 §8)

| 状況 | HTTP | 本文 |
|---|---|---|
| 入力のチェックに通らない | 400 | `{"error": "invalid", "fields": {"stop": "指値より小さくしてください"}}` |
| 最新の基準日でない(記録の途中で土曜の更新が来たなど) | 409 | `{"error": "not_latest", "latest": "2026-12-04"}` |
| ほかの端末で先に直されていた(`version` が違う) | 409 | `{"error": "conflict", "order": {今の記録}}` |
| その記録が無い | 404 | `{"error": "not_found"}` |
| 送り元が違う・JSON でない | 403 / 415 | `{"error": "forbidden"}` |
| 呼べない人(本人がバッチの API を呼んだなど) | 403 | `{"error": "forbidden"}` |
| Mac からクラウドにつながらない | 502 | `{"error": "sim_unreachable"}`(Mac のポータルが返す。§14.4) |
| `[cloud] enabled` が false | 503 | `{"error": "sim_disabled"}`(Mac のポータルが返す。画面は記録のボタンを出さない) |

### 14.4 Mac のポータルの取り次ぎ(`server/stockportal/api/sim.py`)
- `/api/sim/{path}` の `GET`・`POST`・`PATCH` を、`[cloud] sim_base_url`(必須。`https://` で始まること)の同じ URL へ、`httpx` でそのまま送る。応答の状態と本文をそのまま返す。
  - 付ける見出し: `CF-Access-Client-Id`・`CF-Access-Client-Secret`(`.env` の `CF_ACCESS_CLIENT_ID`・`CF_ACCESS_CLIENT_SECRET`)と、`X-Sim-Via: mac`。
  - ブラウザから来た見出しは、`Content-Type` 以外は送らない。Cookie も送らない。
  - 時間の上限は10秒。つながらない・時間切れは 502 `sim_unreachable`。
- 書き込み(`POST`・`PATCH`)は、取り次ぐ前に次を確かめる。通らなければ 403。
  - `Origin` が、要求の `Host` と同じ(`http://<Host>`)。ほかのサイトの画面から書き込ませない(§9.1)。
  - `Content-Type` が `application/json`。
  - 本文が 8KB 以下。
- `/api/sim/export`・`/api/sim/results` は取り次がない(404)。ブラウザからバッチの API を呼べないようにする。
- 接続元の制限(§9.1)はほかの API と同じ。
- 鍵はブラウザに渡さない。応答にも入れない。

### 14.5 Pages Functions(`cloud/lib/sim.js`・`cloud/functions/api/[[path]].js`)
- `/api/sim/*` だけ、`GET` に加えて `POST`・`PATCH` を受ける。ほかの URL はこれまでどおり `GET`・`HEAD` だけ。
- **呼んだ人の見分け方**: `verifyAccess` を、検証に通ったら証明の中身を返す形に変える。
  - `email` があれば本人(ブラウザ)。`via` は `cloud`。
  - `common_name` が `SIM_CLIENT_ID`(`wrangler.toml` の `[vars]`。サービストークンの Client ID)と同じなら Mac。`X-Sim-Via: mac` のときは本人として扱い、`via` は `mac`。そうでなければバッチとして扱う。
  - バッチの API(`export`・`results`)は Mac のサービストークンだけが呼べる。本人の操作の API は、本人と Mac が呼べる。
- **書き込みの前に確かめること**: `Content-Type: application/json`、本文 8KB 以下。ブラウザからの書き込み(`email` のとき)は `Origin` が自分のサイトと同じこと。
- **入力のチェック**(基本設計書 §5.11 (2)。画面と同じ決まり)
  - `entry`・`stop`・`target`: 有限の数で 0 < `stop` < `entry` < `target`。
  - `shares`: 100 以上の 100 の倍数。`hold_days`: 1〜60 の整数。
  - `order_start` ≥ `min_start`、`order_end` ≥ `order_start`、`order_end` は `order_start` から10営業日以内。
  - `basis_note`・`reason_note`: 500字まで。前後の空白を除く。
  - `base_date` が `_data/weekly/dates.json` の最新と同じ(違えば 409 `not_latest`)。
- **既定の期間と開始日の下限**(基本設計書 §5.11 (5))
  - 営業日は `_data/calendar.json`(§14.8 で書き出しに足す)で決める。
  - 今の日本時間が営業日の 9:00 より前なら、その日。そうでなければ、次の営業日。これを `min_start` とし、`order_start` の既定にもする。
  - `order_end` の既定は、`order_start` と同じ週(月〜日)の最後の営業日。`order_start` がその日なら、次の週の最後の営業日。
  - 直すとき(`PATCH`)の下限は、もとの `order_start` と、その時点の `min_start` の早い方。
- **記録した時点の判定(`snapshot`)の作り方**(`POST` と `GET /api/sim/new`)
  - `_data/weekly/<最新>/verdicts.json` からその銘柄の行を取り、`close`・`market`・`s33`・`market_cap_oku` と5つの手法の判定・局面を写す。業種名は同じファイルの `sectors` から引く。
  - 判定のもと(`basis`)は `_data/weekly/<最新>/detail/<コードの先頭2文字>.json` の、その手法のシグナルのうち、向きが判定と同じで日付がいちばん新しいもの(G-21 の「判定のもと」と同じ決め方)。判定が買い・売り以外なら `null`。
  - 買いの数は基本設計書 §6.9 のとおり(食い違いも買いに数える)。
  - ブラウザから送られた判定は使わない。いつも Functions が読み直す。
- **書き込み**: D1 の `batch()` で、記録の表と履歴の表を1回でまとめて書く(途中で失敗したら、どちらも書かない)。
  - 直す・取り消す・元に戻すは `UPDATE … WHERE id = ? AND version = ?` とし、変わった行が0なら 409 `conflict`。
  - 直すとき、今の日本時間の日付が `order_start` 以降で、値段・期間・保有日数のどれかが変わったら `edited_after_start = 1` にする。
  - 履歴の `changes` には、変わった欄だけを `[前, 後]` で入れる。
- **結果の書き込み**(`POST /api/sim/results`): `sim_results` を全部消してから入れ直し、`sim_meta` を書く。これも1回の `batch()` で行う。

### 14.6 土曜の判定(`stockportal.batch.sim`。週次の処理の手順5)
`python -m stockportal.batch.sim --as-of YYYY-MM-DD [--no-write]`

1. `GET /api/sim/export` で全部の行を取る(サービストークン。時間の上限30秒)。
2. **バックアップ**: 取った中身を `data/sim/backup/sim_<YYYYMMDD>.json` に書く(一時ファイルに書いてから名前を変える)。新しい順に26週分を残し、それより古いものは消す。
3. 取り消していない記録ごとに、`batch/evaluate/rules.py` の `simulate()` で判定する。推奨銘柄の成績と同じ関数を使う。
   - `entry`・`stop`・`target`・`order_start`・`order_end`・`hold=hold_days`・`as_of=--as-of`。
   - 日足は `batch/evaluate` の `DailyBars`(J-Quants のキャッシュ。調整前の値)。
   - 結果に、判定に使った記録の `version` を `order_version` として添える。
4. `POST /api/sim/results` で全件を書き戻す(`judged_at` は今、`as_of` は `--as-of`)。`--no-write` のときは書かずに、結果を標準出力に出すだけ。
5. `data/sim/last.json` に `{"as_of", "judged_at", "count"}` を書く。週次の処理はこれで成否を見る(§4.4)。

- 記録は多くても週に数件なので、数秒で終わる。
- つながらないときは失敗にする(手順6 の `publish` はそのまま動く)。G-25 の「結果の判定」の日時が古いままになり、気づける。
- `[cloud] enabled` が false のときは動かさない(`skipped`)。

### 14.7 画面(`web/`)
| ファイル | 中身 |
|---|---|
| `lib/sim.ts` | 計算(R:R・リスク%・リワード%・損失の見込み額・終値からの差。基本設計書 §6.11)、入力のチェック(Functions と同じ決まり。画面の中ですぐ出すため)、状態の決め方(取り消し → 「取り消し」、結果が無いか `order_version` が古い → 「判定待ち」、そうでなければ結果の `status`)、集計(基本設計書 §5.10 (2))、状態での絞り込み |
| `lib/api.ts` | `/api/sim/*` の呼び出しと型を足す。書き込みは `fetch` に `method`・`Content-Type: application/json` を付ける |
| `lib/components/SimForm.svelte` | 注文の入力(基本設計書 §5.11)。PC は右から出す枠(`dialog` 要素。幅 560px)、スマホ(768px 未満)は画面いっぱい。開くと `GET /api/sim/new` を呼ぶ |
| `lib/components/SimDots.svelte` | 記録した時点の5つの丸と買いの数(G-21 の丸と同じ見た目) |
| `lib/components/SimSwitch.svelte` | スマホの「判定表|買いシミュレーション」の切り替え(960px 未満だけ出す)。G-21 と G-25 の見出しの上に置く |
| `routes/sim/+page.svelte` | G-25(基本設計書 §5.10)。PC は列の見出しを付けた一覧、スマホは1件1枚のカード |
| `routes/weekly/verdicts/+page.svelte` | 行を開いたところに「＋ 買いの注文を記録する」(最新の基準日のときだけ)。`GET /api/sim/orders` を読んで、取り消していない記録がある銘柄に「記録あり」。読めなくても判定表は出す |
| `lib/nav.ts` | `NAV_GROUPS` に「シミュレーション」(買いシミュレーション `/sim`)を足す。`TAB_BAR` の「判定表」の `match` に `/sim` を足す |

- 状態の札に「判定待ち」(中立の色)を足す(§14.2)。基本設計書 §5.10 (3) の札の一覧にも足した。
- 記録・直す・取り消すが成功したら、`GET /api/sim/orders` を読み直す。
- 409 `conflict` のときは入力の枠を閉じずに、基本設計書 §8 の文を出し、「開き直す」ボタンで今の記録を読み直す。
- 409 `not_latest` のときは「判定表が新しい週に更新されました。開き直してください」。
- 502・503 のときは、入力した値を残したまま基本設計書 §8 の文を出す。
- 入力の途中の値は保存しない(閉じると消える)。

### 14.8 クラウド版への書き出しと入れ方の追加
- `publish`(§13.2)の書き出しに足すもの
  - `calendar.json`: 営業日の一覧(1年前から、J-Quants から取れる約400日先まで)。`status_base.json` の週の一覧と同じ元から作る。
  - `wrangler.toml` に `[[d1_databases]]`(`binding = "SIM_DB"`・`database_name = "stockportal-sim"`・`database_id`)、`migrations_dir`、`[vars]` の `SIM_CLIENT_ID` を足す。値は `config.toml` の `[cloud]` から入れる。
  - 判定表の JSON には `close` が入る(§5.2)。
- `config.toml` の `[cloud]` に足すもの: `sim_database_id`(D1 の ID。秘密ではない)、`sim_client_id`(サービストークンの Client ID)、`sim_base_url`(取り次ぎ先。必須)。3つがそろい、`sim_base_url` が `https://` で始まるときだけ使える。Pages の URL はプロジェクト名と違うことがある(`stockportal` → `stockportal-3i5`)ので、プロジェクト名から推し量らない。
- `.env` に足すもの: `CF_ACCESS_CLIENT_ID`・`CF_ACCESS_CLIENT_SECRET`(サービストークン)。`CLOUDFLARE_API_TOKEN` には D1 の編集の権限を足す(表の作成と作り変えのため)。
- 送り出し(`publish` の `deploy()`。`install.sh` からも週次の処理からも通る)は、`wrangler pages deploy` の前に `wrangler d1 migrations apply stockportal-sim --remote` を動かす(まだ当てていない作り変えだけが当たる。確認を求めないよう `CI=true`)。
- **Cloudflare 側で本人が行う設定**(1回だけ。鍵はチャットに貼らず、`.env` に直接書く)
  1. API トークンに「Account › D1 › Edit」を足す。
  2. Zero Trust › Access › Service Auth で、サービストークン `stockportal-mac` を作る。Client ID と Client Secret を `.env` に書く。
  3. ポータルの Access のアプリに、ポリシーを1つ足す(Action: Service Auth、Include: Service Token `stockportal-mac`)。
  4. D1 のデータベースは `wrangler d1 create stockportal-sim` で作る(API トークンの権限を足したあとなら、こちらで動かせる)。出てきた ID を `config.toml` に書く。

### 14.9 テスト
| 対象 | やり方 |
|---|---|
| `cloud/lib/sim.js` | `cloud/test/sim.test.js`(`npm test`)。D1 の代わりに node の `node:sqlite`(メモリの中)で同じ表を作り、`prepare`・`bind`・`all`・`run`・`batch` だけをまねる。確かめること: 入力のチェックの全項目、既定の期間(平日の 8:59 と 9:00、金曜、祝日の前、年末年始)、最新でない基準日(409)、`version` の食い違い(409)、取り消しと元に戻す、`edited_after_start`、履歴の `changes`、呼んだ人の見分け方(本人・Mac・バッチ・知らないサービストークン)、`Origin` の確認、`snapshot` の判定のもと(食い違い・中立は `null`) |
| `server/stockportal/api/sim.py` | `httpx.MockTransport` で、見出しの付け替え(Cookie を送らない・鍵を付ける)、`Origin` と `Content-Type` の確認、8KB の上限、`export`・`results` を取り次がない、つながらないときの 502、`enabled = false` の 503 |
| `stockportal.batch.sim` | 作った日足と記録で、判定・`order_version`・取り消しを除くこと・バックアップの26週の残し方・`--no-write` |
| 判定表の `close` | `test_api.py` に、日足のファイルがあるとき・無いとき(`null`)を足す |
| `web/src/lib/sim.ts` | Vitest。計算(R:R の四捨五入)、入力のチェック、状態(判定待ち・取り消し)、集計(取り消しと判定できないものを除く)、絞り込み |
| 通しの確認 | `wrangler pages dev`(手元の D1)で、PC とスマホの幅で記録・直す・取り消す・元に戻すを行い、土曜の判定を `--no-write` と書き込みありの両方で動かす。本番では、テスト用の記録を1件作って取り消す |

### 14.10 確かめたこと(2026-12-03)と、残り
1. **サービストークンの見分け方**: プレビュー(`design-preview`)に送り、本物の Access と D1 で確かめた。Mac の取り次ぎ(`X-Sim-Via: mac`)は本人として記録を読め、バッチは `export` を読め、バッチが本人の API を呼ぶと 403、トークンなしはログインの画面(302)。`common_name` が無い場合に備え、Access を通った要求の `CF-Access-Client-Id` でも見る。
2. **書き込み**: `wrangler pages dev`(手元の D1)で、記録・直す・ほかの端末との食い違い(409。履歴は増えない)・入力のチェック・別のサイトからの書き込み(403)を確かめた。`UPDATE` が当たったときだけ履歴を書く `changes()` も、D1 の `batch()` の中で効いた。本番の D1 では、まだ書き込んでいない(テストの記録を残さないため)。
3. **土曜の判定**: プレビューに対して `--no-write` で動かし、`export` を取ってバックアップを書けることを確かめた。
4. 無料プランの CPU 時間(1回 10ms)は、記録が数百件までなら収まる見込み。件数が増えたら測る。
5. **本番に入れたとき(2026-12-04)**: 取り次ぎ先の既定を `https://<project>.pages.dev` にしていたため、本番では `https://stockportal.pages.dev`(他人のサイト)に、サービストークンを付けた `GET /api/sim/orders` を1回送った。応答が JSON でなかったので 502 になり、気づいた。すぐに `sim_base_url` を設定して止め、既定をなくした(`sim_base_url` が無ければ使えない)。送ってしまったトークンの Secret は作り直す。設定したあとは、本番の取り次ぎで記録を読めた(200)。
6. 記録が増えたときに `GET /api/sim/orders` を全件返し続けてよいか(数年で数百件の見込み。1,000件を超えたら、ページに分けるかを決める)。

