/** 株数の目安(基本設計書 §6.10・詳細設計書 §8.8)。 */

export const RISK_LIMIT = 0.05; // 1回のリスク上限は投資資金の5%
export const UNIT = 100; // 単元

export type Shares = {
  riskLimit: number;
  perShare: number | null;
  shares: number | null;
  unitShares: number | null;
};

export function shares(capital: number | null, entry: number | null, stop: number | null): Shares {
  const riskLimit = (capital ?? 0) * RISK_LIMIT;
  const perShare = entry != null && stop != null ? entry - stop : null;
  if (!capital || perShare == null || perShare <= 0) {
    return { riskLimit, perShare, shares: null, unitShares: null };
  }
  const raw = Math.floor(riskLimit / perShare);
  return { riskLimit, perShare, shares: raw, unitShares: Math.floor(raw / UNIT) * UNIT };
}

/** 以前(2026-09-26〜11-30)は資金をこのキーで保存していた。今は保存しない(要件定義書 F2-2) */
export const CAPITAL_KEY = 'stockportal.capital';

/** 前に保存した資金が端末に残っていれば消す */
export function forgetCapital(): void {
  try {
    localStorage.removeItem(CAPITAL_KEY);
  } catch {
    // 使えない環境では何も残っていない
  }
}
