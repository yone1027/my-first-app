"""基準日の終値(詳細設計書 §5.2。2026-12-03 追加)。

J-Quants の日足のキャッシュ ``equities__bars__daily/date=<日>.json.gz`` の調整前の ``C`` を読む(読むだけ)。
判定表の各行に添えて、買いシミュレーションの入力で「終値から ±◯%」を出すのに使う。
"""

from __future__ import annotations

from datetime import date
from pathlib import Path

from ..batch.aggregate.jq import by_date, rows_of, short_code, to_float
from .cache import FileCache


def _closes(path: Path) -> dict[str, float]:
    out: dict[str, float] = {}
    for row in rows_of(path):
        close = to_float(row.get("C"))
        if close is not None:
            out[short_code(str(row.get("Code")))] = close
    return out


class ClosesReader:
    def __init__(self, jquants_raw: Path):
        self.folder = jquants_raw / "equities__bars__daily"
        self._cache = FileCache(max_entries=4)

    def closes(self, day: str) -> dict[str, float]:
        """その日の全銘柄の終値。ファイルが無ければ空。"""
        path = by_date(self.folder).get(date.fromisoformat(day))
        if path is None:
            return {}
        return self._cache.get(path, _closes)
