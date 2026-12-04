-- 買いシミュレーションの記録(詳細設計書 §14.2)。2026-12-03

-- 記録(1注文1行)
CREATE TABLE sim_orders (
  id          TEXT PRIMARY KEY,
  code        TEXT NOT NULL,
  name        TEXT NOT NULL,
  base_date   TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  canceled_at TEXT,
  version     INTEGER NOT NULL DEFAULT 1,
  entry       REAL NOT NULL,
  stop        REAL NOT NULL,
  target      REAL NOT NULL,
  order_start TEXT NOT NULL,
  order_end   TEXT NOT NULL,
  hold_days   INTEGER NOT NULL,
  shares      INTEGER NOT NULL,
  basis_note  TEXT NOT NULL DEFAULT '',
  reason_note TEXT NOT NULL DEFAULT '',
  edited_after_start INTEGER NOT NULL DEFAULT 0,
  snapshot    TEXT NOT NULL
);
CREATE INDEX sim_orders_created ON sim_orders (created_at);

-- 直した履歴(記録・直す・取り消す・元に戻す)
CREATE TABLE sim_history (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES sim_orders (id),
  at       TEXT NOT NULL,
  action   TEXT NOT NULL CHECK (action IN ('create', 'edit', 'cancel', 'restore')),
  changes  TEXT NOT NULL,
  via      TEXT NOT NULL
);
CREATE INDEX sim_history_order ON sim_history (order_id);

-- 結果(土曜のバッチが毎回すべて書き直す)
CREATE TABLE sim_results (
  order_id      TEXT PRIMARY KEY REFERENCES sim_orders (id),
  order_version INTEGER NOT NULL,
  status        TEXT NOT NULL,
  reason        TEXT,
  fill_date     TEXT,
  fill_price    REAL,
  exit_date     TEXT,
  exit_price    REAL,
  ret           REAL,
  days_held     INTEGER,
  last_date     TEXT,
  last_close    REAL,
  note          TEXT
);

-- 判定の時点など
CREATE TABLE sim_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
