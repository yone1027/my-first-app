"""買いシミュレーションの取り次ぎ(詳細設計書 §14.4)。

記録は D1 にあり、読み書きするのはクラウド版の Pages Functions だけ。Mac のポータルは
``/api/sim/*`` を、サービストークンを付けてクラウド版の同じ URL へそのまま送る。
"""

from __future__ import annotations

import logging

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

from ..simclient import SimConfigError, access_headers

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/sim")

MAX_BODY = 8192
TIMEOUT = 10.0
# ブラウザからは呼ばせない(土曜のバッチだけが、クラウド版を直接呼ぶ)
BATCH_ONLY = ("export", "results")


def _error(status: int, error: str) -> JSONResponse:
    return JSONResponse({"error": error}, status_code=status)


def _write_allowed(request: Request, body: bytes) -> JSONResponse | None:
    """書き込みは、このポータルの画面からの JSON だけ(§14.4)。"""
    host = request.headers.get("host", "")
    if not host or request.headers.get("origin") != f"http://{host}":
        return _error(403, "forbidden")
    if not request.headers.get("content-type", "").lower().startswith("application/json"):
        return _error(415, "forbidden")
    if len(body) > MAX_BODY:
        return _error(413, "forbidden")
    return None


@router.api_route("/{rest:path}", methods=["GET", "POST", "PATCH"])
async def relay(request: Request, rest: str) -> Response:
    cfg = request.app.state.services.cfg
    if not cfg.cloud.sim_enabled:
        return _error(503, "sim_disabled")
    if rest.split("/", 1)[0] in BATCH_ONLY:
        return _error(404, "not_found")

    body = await request.body()
    if request.method != "GET":
        refused = _write_allowed(request, body)
        if refused:
            return refused

    try:
        headers = access_headers(cfg)
    except SimConfigError as exc:
        log.error("買いシミュレーションの鍵がありません: %s", exc)
        return _error(503, "sim_disabled")
    headers["X-Sim-Via"] = "mac"
    if request.method != "GET":
        headers["Content-Type"] = "application/json"

    url = f"{cfg.cloud.sim_url}/api/sim/{rest}"
    transport = getattr(request.app.state, "sim_transport", None)  # テストで差し替える
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT, transport=transport, follow_redirects=False) as client:
            response = await client.request(request.method, url, params=request.query_params, headers=headers, content=body or None)
    except httpx.HTTPError as exc:
        log.warning("クラウド版につながりませんでした: %s %s", type(exc).__name__, url)
        return _error(502, "sim_unreachable")

    # Access に止められると、JSON ではなくログインの画面に回される
    if "json" not in response.headers.get("content-type", ""):
        log.warning("クラウド版から JSON 以外が返りました: %s %s", response.status_code, url)
        return _error(502, "sim_unreachable")
    return Response(content=response.content, status_code=response.status_code, media_type="application/json")
