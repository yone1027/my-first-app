"""クラウド版の /api/sim/* を呼ぶための鍵(詳細設計書 §14.4・§14.6)。

鍵は Access のサービストークン(``.env`` の ``CF_ACCESS_CLIENT_ID``・``CF_ACCESS_CLIENT_SECRET``)。
値はログにも応答にも出さない。
"""

from __future__ import annotations

from . import config
from .batch.publish.deploy import read_env

ID_KEY = "CF_ACCESS_CLIENT_ID"
SECRET_KEY = "CF_ACCESS_CLIENT_SECRET"


class SimConfigError(Exception):
    """設定か鍵が足りない。"""


def access_headers(cfg: config.Config) -> dict[str, str]:
    if not cfg.cloud.sim_enabled:
        raise SimConfigError("[cloud] の enabled・sim_database_id・sim_client_id がそろっていません")
    secrets = read_env(cfg.cloud.env_file)
    missing = [k for k in (ID_KEY, SECRET_KEY) if not secrets.get(k)]
    if missing:
        raise SimConfigError(f"{cfg.cloud.env_file} に {', '.join(missing)} がありません")
    return {"CF-Access-Client-Id": secrets[ID_KEY], "CF-Access-Client-Secret": secrets[SECRET_KEY]}
