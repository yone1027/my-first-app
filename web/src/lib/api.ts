/** API の呼び出し(詳細設計書 §5)。書き込むのは買いシミュレーションの /api/sim/* だけ(§14.3)。 */

export type ApiError = {
  error: string;
  detail?: string;
  latest?: string | null;
  file?: string;
  fields?: Record<string, string>; // 入力のチェックに通らなかった欄(§14.3)
  order?: SimOrder; // ほかの端末で先に直されていたときの、今の記録
};

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiError
  ) {
    super(`${status} ${body.error}`);
  }
}

async function get<T>(path: string, fetcher: typeof fetch = fetch): Promise<T> {
  const response = await fetcher(path, { headers: { accept: 'application/json' } });
  if (!response.ok) {
    let body: ApiError = { error: 'unknown' };
    try {
      body = (await response.json()) as ApiError;
    } catch {
      /* 本文が無い応答(403 など) */
    }
    throw new ApiFailure(response.status, body);
  }
  return (await response.json()) as T;
}

/** 書き込み(買いシミュレーションだけ)。本文は JSON。 */
async function send<T>(method: 'POST' | 'PATCH', path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch {
    throw new ApiFailure(0, { error: 'network' });
  }
  if (!response.ok) {
    let parsed: ApiError = { error: 'unknown' };
    try {
      parsed = (await response.json()) as ApiError;
    } catch {
      /* 本文が無い応答 */
    }
    throw new ApiFailure(response.status, parsed);
  }
  return (await response.json()) as T;
}

/** 失敗しても画面を止めない読み込み。カードごとの部分失敗に使う(§8.2)。 */
export async function tryGet<T>(path: string, fetcher: typeof fetch = fetch): Promise<{ data: T | null; error: ApiFailure | null }> {
  try {
    return { data: await get<T>(path, fetcher), error: null };
  } catch (error) {
    return { data: null, error: error instanceof ApiFailure ? error : new ApiFailure(0, { error: 'network' }) };
  }
}

export const api = {
  status: (f?: typeof fetch) => get<Status>('/api/status', f),
  theme: (f?: typeof fetch) => get<Record<string, string | string[]>>('/api/theme', f),
  japan: (period: string, f?: typeof fetch) => get<Japan>(`/api/market/japan?period=${period}`, f),
  segments: (period: string, f?: typeof fetch) => get<Segments>(`/api/market/segments?period=${period}`, f),
  sectors: (period: string, scope: string, f?: typeof fetch) =>
    get<Sectors>(`/api/market/sectors?period=${period}&scope=${scope}`, f),
  dates: (f?: typeof fetch) => get<Dates>('/api/weekly/dates', f),
  verdicts: (date: string, f?: typeof fetch) => get<Verdicts>(`/api/weekly/${date}/verdicts`, f),
  verdictDetail: (date: string, code: string, f?: typeof fetch) =>
    get<VerdictDetail>(`/api/weekly/${date}/verdicts/${code}`, f),
  picks: (date: string, f?: typeof fetch) => get<Picks>(`/api/weekly/${date}/picks`, f),
  candidates: (date: string, f?: typeof fetch) => get<Candidates>(`/api/weekly/${date}/candidates`, f),
  evaluation: (f?: typeof fetch) => get<Evaluation>('/api/weekly/evaluation', f),
  search: (q: string, f?: typeof fetch) => get<SearchHit[]>(`/api/search?q=${encodeURIComponent(q)}`, f),
  // 買いシミュレーション(§14.3)
  simNew: (code: string) => get<SimNew>(`/api/sim/new?code=${encodeURIComponent(code)}`),
  simOrders: () => get<SimOrders>('/api/sim/orders'),
  simCreate: (body: SimInput & { code: string; base_date: string }) => send<SimOrder>('POST', '/api/sim/orders', body),
  simEdit: (id: string, version: number, body: Partial<SimInput>) =>
    send<SimOrder>('PATCH', `/api/sim/orders/${encodeURIComponent(id)}`, { ...body, version }),
  simCancel: (id: string, version: number) => send<SimOrder>('POST', `/api/sim/orders/${encodeURIComponent(id)}/cancel`, { version }),
  simRestore: (id: string, version: number) => send<SimOrder>('POST', `/api/sim/orders/${encodeURIComponent(id)}/restore`, { version })
};

// ---- 応答の形(§5.3・§5.4)----

export type Week = { start: string | null; end: string; days: number | null; short: boolean | null };
export type Params = { period: string; weeks: number; recent: number; scope?: string };

export type Status = {
  now: string;
  expected_week_end: string | null;
  delayed_after: string;
  market: { data_week_end: string | null; last_updated: string | null; delayed: boolean };
  weekly: {
    latest_date: string | null;
    last_updated: string | null;
    delayed: boolean;
    steps: Record<string, string>;
  };
};

export type Series = (number | null)[];

export type Japan = {
  params: Params;
  as_of_week: { start: string | null; end: string | null };
  weeks: Week[];
  turnover: { latest: number | null; avg13: number | null; ratio13: number | null; percentile: number | null; series: Series; ma13: Series };
  topix: { close: Series; ma13: Series; ma26: Series; ma52: Series };
  allocation: { segment: string; share_latest: number | null; share_change_pt: number | null }[];
  investors: Investors;
  valuation: {
    per: Series; eps: Series; n_target: number | null; n_excluded_loss: number | null;
    per_change: number | null; per_change_pct: number | null; eps_change_pct: number | null; topix_change_pct: number | null;
  };
  indicators: { key: string; values: Series; latest: number | null; change: number | null; last_obs: string | null; not_built: string | null }[];
  manifest: { generated_at: string | null; latest_week_end: string | null };
};

export type Investors = {
  section: string;
  latest_published: { end: string; pub_date: string | null } | null;
  subjects: { key: string; series: Series; total: number | null; avg_recent: number | null; avg_period: number | null }[];
  summary: { up: string[]; down: string[] } | null;
  not_built?: string | null;
};

export type Segments = {
  params: Params;
  weeks: Week[];
  segments: {
    segment: string; share: Series; share_latest: number | null; share_avg_period: number | null;
    share_avg_recent: number | null; period_average_ratio: number | null; turnover: Series;
    per: Series; np_sum: Series; n_target: number | null; np_change_pct: number | null; investors: Investors;
  }[];
};

export type Sectors = {
  params: Params;
  weeks: Week[];
  summary: { up: { s33: string; name: string; ratio: number }[]; down: { s33: string; name: string; ratio: number }[] };
  sectors: {
    s33: string; name: string; share_latest: number | null; share_avg_period: number | null;
    period_average_ratio: number | null; emphasis: 'top' | 'bottom' | null; heat: Series;
  }[];
};

export type Dates = {
  latest: string | null;
  dates: { date: string; weekday: string; has: { verdicts: boolean; picks: boolean; candidates: boolean } }[];
};

export type VerdictCode = 'buy' | 'neutral' | 'sell' | 'unknown' | 'conflict';
export type VerdictRow = {
  code: string; name: string; market: string; s33: string; market_cap_oku: number | null;
  v: Record<string, [VerdictCode | null, string | null]>;
};
export type Verdicts = {
  date: string;
  methods: { key: string; label: string; timeframe: string | null }[];
  universe_count: number;
  sectors: { s33: string; name: string }[];
  phases: Record<string, string[]>;
  rows: VerdictRow[];
  failed: { code: string; name: string | null; reason: string | null }[];
};

export type Signal = {
  date: string | null; direction: string | null; name: string | null;
  basis: string; provisional: boolean;
  evidence: { label?: string; date?: string; values?: Record<string, number> }[];
};
export type MethodResult = {
  verdict: string | null; phase_label: string | null; timeframe: string | null;
  signals: Signal[]; notes: string[];
};
export type VerdictDetail = {
  code: string; name: string | null;
  methods: Record<string, MethodResult | Record<string, MethodResult>>;
};

export type Pick = {
  rank: number | null; code: string; name: string; sector_name: string | null;
  close: number | null; entry: number | null; stop: number | null; target: number | null;
  rr: number | null; confluence: number | null; confluence_names: string | null;
  p_fill: number | null; p_target: number | null; p_stop: number | null; p_time: number | null;
  ev_fill: number | null; ev_order: number | null;
  /** md の(実際に注文する)値段。画面と成績の判定はこちらを使う(§6.11) */
  entry_md?: number | null; stop_md?: number | null; target_md?: number | null;
  ladder: Record<string, string | number | null>[];
  outcome?: Outcome | null;
};
export type Picks = {
  date: string;
  header: {
    validity: { start?: string; end?: string; text?: string } | null;
    validity_calendar?: { start: string; end: string; days: number };
    settlement: string | null; universe: number | null; plans: number | null;
    criteria_badges: string[]; model: string | null;
  };
  picks: Pick[];
  reference: Record<string, string | number | null>[];
  limits: { bullets: string[]; table: Record<string, string | number | null>[] };
};

export type Candidate = {
  rank: number; code: string; name: string; s33: string; market_cap_oku: number | null;
  method: string; method_filter: string | null; level: string; formed_on: string;
  entry: number | null; stop_line: string; stop: number | null;
  hold_pct: number | null; touches: number | null;
  risk_pct: number | null; reward_pct: number | null; rr: number | null;
};
export type Candidates = {
  date: string;
  method_filters: { key: string; label: string }[];
  rows: Candidate[];
};

export type SearchHit = { code: string; name: string; market: string; in_universe: boolean };

// ---- 来週の買い注文の候補の成績(§6.11)----
export type OutcomeStatus = 'ordering' | 'unfilled' | 'holding' | 'win' | 'lose' | 'unknown';
export type OutcomeReason = 'target' | 'stop' | 'time';
export type Outcome = {
  date: string; code: string; name: string | null; sector_name: string | null; rank: number | null;
  entry: number | null; stop: number | null; target: number | null;
  order_start: string | null; order_end: string | null;
  p_fill: number | null; p_target: number | null; p_stop: number | null;
  status: OutcomeStatus; reason: OutcomeReason | null;
  fill_date: string | null; fill_price: number | null;
  exit_date: string | null; exit_price: number | null;
  ret: number | null; days_held: number | null;
  last_date: string | null; last_close: number | null;
  note: string | null;
};
export type EvaluationSummary = {
  total: number;
  count: Record<OutcomeStatus, number>;
  reasons: Record<'win' | 'lose', Record<OutcomeReason, number>>;
  decided: number; filled: number; fill_rate: number | null;
  settled: number; mean_ret: number | null;
  predicted_fill: number | null; predicted_target: number | null; predicted_stop: number | null;
  actual_target: number | null; actual_stop: number | null;
};
export type Evaluation = { as_of: string; generated_at: string; summary: EvaluationSummary; rows: Outcome[] };

// ---- 買いシミュレーション(詳細設計書 §14.2・§14.3)----

export type SimMethodSnapshot = { verdict: VerdictCode; phase: string | null; basis: { name: string | null; date: string | null } | null };
export type SimSnapshot = {
  close: number | null;
  market: string | null;
  s33: string | null;
  sector_name: string | null;
  market_cap_oku: number | null;
  buy_count: number;
  methods: Record<string, SimMethodSnapshot>;
};
export type SimInput = {
  entry: number;
  stop: number;
  target: number;
  order_start: string;
  order_end: string;
  hold_days: number;
  shares: number;
  basis_note: string;
  reason_note: string;
};
export type SimResult = {
  order_version: number;
  status: OutcomeStatus;
  reason: OutcomeReason | null;
  fill_date: string | null;
  fill_price: number | null;
  exit_date: string | null;
  exit_price: number | null;
  ret: number | null;
  days_held: number | null;
  last_date: string | null;
  last_close: number | null;
  note: string | null;
};
export type SimHistory = { id: number; at: string; action: 'create' | 'edit' | 'cancel' | 'restore'; changes: Record<string, unknown>; via: string };
export type SimOrder = SimInput & {
  id: string;
  code: string;
  name: string;
  base_date: string;
  created_at: string;
  updated_at: string;
  canceled_at: string | null;
  version: number;
  edited_after_start: boolean;
  snapshot: SimSnapshot;
  result: SimResult | null;
  history: SimHistory[];
};
export type SimOrders = { judged_at: string | null; judged_as_of: string | null; orders: SimOrder[] };
export type SimNew = {
  base_date: string;
  code: string;
  name: string;
  snapshot: SimSnapshot;
  defaults: { order_start: string; order_end: string; hold_days: number };
  min_start: string;
};
