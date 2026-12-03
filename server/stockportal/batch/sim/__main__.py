"""買いシミュレーションの判定(詳細設計書 §14.6)。週次の処理の手順5。

``python -m stockportal.batch.sim --as-of YYYY-MM-DD [--no-write]``

1. クラウド版の ``GET /api/sim/export`` で記録を全部取る(サービストークン)
2. Mac にバックアップを書く(``data/sim/backup/sim_<YYYYMMDD>.json``。26週分を残す)
3. 取り消していない記録を、推奨銘柄の成績と同じ ``simulate()`` で判定する
4. ``POST /api/sim/results`` で全件を書き戻す
5. ``data/sim/last.json`` を書く(週次の処理はこれで成否を見る)
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from dataclasses import asdict
from datetime import date, datetime
from pathlib import Path

import httpx

from ... import config
from ...simclient import SimConfigError, access_headers
from ..evaluate.__main__ import DailyBars
from ..evaluate.rules import Outcome, simulate

log = logging.getLogger("stockportal.sim")

KEEP_BACKUPS = 26
TIMEOUT = 30.0


def judge(orders: list[dict], bars: DailyBars, as_of: date) -> list[dict]:
    """取り消していない記録を判定する。結果には判定に使った version を添える。"""
    out = []
    for order in orders:
        if order.get("canceled_at"):
            continue
        try:
            start = date.fromisoformat(order["order_start"])
            end = date.fromisoformat(order["order_end"])
            series = bars.series(order["code"], start, as_of)
            outcome = simulate(series, order["entry"], order["stop"], order["target"], start, end, as_of, hold=int(order["hold_days"]))
        except (OSError, ValueError, KeyError, TypeError) as exc:
            log.warning("%s %s: 判定できません: %s", order.get("id"), order.get("code"), exc)
            outcome = Outcome("unknown", note="日足を読めません")
        found = {k: (v.isoformat() if isinstance(v, date) else v) for k, v in asdict(outcome).items() if k != "extra"}
        out.append({"order_id": order["id"], "order_version": order["version"], **found})
    return out


def write_json(path: Path, payload) -> None:
    """一時ファイルに書いてから名前を変える。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    tmp.chmod(0o600)  # 自分の取引の記録なので、本人だけが読めるようにする
    tmp.replace(path)


def backup(folder: Path, as_of: date, exported: dict) -> Path:
    path = folder / f"sim_{as_of.strftime('%Y%m%d')}.json"
    write_json(path, exported)
    old = sorted(folder.glob("sim_*.json"))[:-KEEP_BACKUPS]
    for stale in old:
        stale.unlink()
    return path


def run(cfg: config.Config, as_of: date, write: bool, client: httpx.Client | None = None) -> dict:
    headers = access_headers(cfg)
    base = cfg.cloud.sim_url
    own = client is None
    client = client or httpx.Client(timeout=TIMEOUT)
    try:
        response = client.get(f"{base}/api/sim/export", headers=headers)
        response.raise_for_status()
        exported = response.json()
        folder = cfg.paths.portal_data / "sim"
        path = backup(folder / "backup", as_of, exported)
        log.info("バックアップを書きました: %s(記録 %d 件)", path, len(exported.get("orders", [])))

        results = judge(exported.get("orders", []), DailyBars(cfg.paths.jquants_raw), as_of)
        judged_at = datetime.now().astimezone().isoformat(timespec="seconds")
        counts: dict[str, int] = {}
        for r in results:
            counts[r["status"]] = counts.get(r["status"], 0) + 1
        log.info("判定しました: %s", counts)
        if not write:
            print(json.dumps(results, ensure_ascii=False, indent=1))
            return {"count": len(results), "written": False}

        posted = client.post(
            f"{base}/api/sim/results",
            headers={**headers, "Content-Type": "application/json"},
            content=json.dumps({"judged_at": judged_at, "as_of": as_of.isoformat(), "results": results}),
        )
        posted.raise_for_status()
        summary = {"as_of": as_of.isoformat(), "judged_at": judged_at, "count": len(results)}
        write_json(folder / "last.json", summary)
        return {**summary, "written": True}
    finally:
        if own:
            client.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="買いシミュレーションの判定(詳細設計書 §14.6)")
    parser.add_argument("--as-of", help="この日までの日足で判定する(YYYY-MM-DD。既定は今日)")
    parser.add_argument("--no-write", action="store_true", help="書き戻さずに、結果を表示するだけ")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    cfg = config.load()
    as_of = date.fromisoformat(args.as_of) if args.as_of else date.today()
    try:
        summary = run(cfg, as_of, write=not args.no_write)
    except SimConfigError as exc:
        log.error("%s", exc)
        return 1
    except httpx.HTTPError as exc:
        # 鍵は URL にも見出しにも出さない(例外の文には URL と状態だけが入る)
        log.error("クラウド版につながりませんでした: %s", exc)
        return 1
    log.info("終わりました: %s", summary)
    return 0


if __name__ == "__main__":
    sys.exit(main())
