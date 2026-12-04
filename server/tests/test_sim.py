"""買いシミュレーション(詳細設計書 §14.9)。Mac の取り次ぎと土曜の判定。"""

from __future__ import annotations

import dataclasses
import gzip
import json
from datetime import date

import httpx
import pytest
from starlette.testclient import TestClient

from stockportal.app import create_app
from stockportal.batch.evaluate.__main__ import DailyBars
from stockportal.batch.sim import __main__ as sim_batch
from stockportal.readers.bars import ClosesReader

ENV = "CF_ACCESS_CLIENT_ID=abc.access\nCF_ACCESS_CLIENT_SECRET=s3cret\n"


@pytest.fixture
def sim_cfg(cfg, tmp_path):
    env = tmp_path / ".env"
    env.write_text(ENV, encoding="utf-8")
    cloud = dataclasses.replace(
        cfg.cloud, enabled=True, project="example", env_file=env, sim_database_id="db", sim_client_id="abc.access",
        sim_base_url="https://example-3i5.pages.dev/"
    )
    paths = dataclasses.replace(cfg.paths, portal_data=tmp_path / "data")
    return dataclasses.replace(cfg, cloud=cloud, paths=paths)


def relay_client(sim_cfg, handler):
    app = create_app(sim_cfg)
    app.state.sim_transport = httpx.MockTransport(handler)
    return TestClient(app, base_url="http://localhost:8765", client=("127.0.0.1", 40000))


def json_reply(status=200, body=None):
    return httpx.Response(status, json=body if body is not None else {"ok": True})


# ---- 取り次ぎ(§14.4)----


def test_relay_adds_the_token_and_drops_browser_headers(sim_cfg):
    seen = {}

    def handler(request: httpx.Request):
        seen["url"] = str(request.url)
        seen["headers"] = dict(request.headers)
        seen["body"] = request.content
        return json_reply(201, {"id": "x"})

    client = relay_client(sim_cfg, handler)
    r = client.post(
        "/api/sim/orders",
        json={"code": "7203"},
        headers={"Origin": "http://localhost:8765", "Cookie": "a=b", "Authorization": "Bearer t"},
    )
    assert r.status_code == 201
    assert r.json() == {"id": "x"}
    assert seen["url"] == "https://example-3i5.pages.dev/api/sim/orders"
    h = seen["headers"]
    assert h["cf-access-client-id"] == "abc.access"
    assert h["cf-access-client-secret"] == "s3cret"
    assert h["x-sim-via"] == "mac"
    assert "cookie" not in h and "authorization" not in h
    assert json.loads(seen["body"]) == {"code": "7203"}
    # 鍵は応答に出さない
    assert "s3cret" not in r.text


def test_relay_passes_the_query_and_status(sim_cfg):
    def handler(request: httpx.Request):
        assert request.url.params["code"] == "7203"
        return json_reply(404, {"error": "not_in_latest"})

    r = relay_client(sim_cfg, handler).get("/api/sim/new?code=7203")
    assert r.status_code == 404
    assert r.json()["error"] == "not_in_latest"


@pytest.mark.parametrize(
    ("headers", "status"),
    [
        ({"Origin": "https://evil.example"}, 403),
        ({}, 403),
        ({"Origin": "http://localhost:8765", "Content-Type": "text/plain"}, 415),
    ],
)
def test_relay_refuses_writes_from_elsewhere(sim_cfg, headers, status):
    called = []
    client = relay_client(sim_cfg, lambda req: called.append(req) or json_reply())
    body = json.dumps({"version": 1})
    r = client.request("PATCH", "/api/sim/orders/x", content=body, headers={"Content-Type": "application/json", **headers})
    assert r.status_code == status
    assert called == []


def test_relay_refuses_large_bodies(sim_cfg):
    client = relay_client(sim_cfg, lambda req: json_reply())
    r = client.post("/api/sim/orders", content=b"{" + b" " * 9000 + b"}", headers={"Origin": "http://localhost:8765", "Content-Type": "application/json"})
    assert r.status_code == 413


@pytest.mark.parametrize("path", ["/api/sim/export", "/api/sim/results"])
def test_relay_does_not_expose_the_batch_api(sim_cfg, path):
    called = []
    r = relay_client(sim_cfg, lambda req: called.append(req) or json_reply()).get(path)
    assert r.status_code == 404
    assert called == []


def test_relay_reports_unreachable(sim_cfg):
    def down(request):
        raise httpx.ConnectError("down")

    assert relay_client(sim_cfg, down).get("/api/sim/orders").json() == {"error": "sim_unreachable"}
    # Access に止められてログインの画面が返ったときも
    login = relay_client(sim_cfg, lambda req: httpx.Response(302, headers={"location": "https://x"}))
    assert login.get("/api/sim/orders").status_code == 502


def test_relay_is_off_without_the_settings(cfg, sim_cfg, tmp_path):
    off = dataclasses.replace(sim_cfg, cloud=dataclasses.replace(sim_cfg.cloud, sim_client_id=""))
    assert relay_client(off, lambda req: json_reply()).get("/api/sim/orders").status_code == 503
    no_key = dataclasses.replace(sim_cfg, cloud=dataclasses.replace(sim_cfg.cloud, env_file=tmp_path / "none.env"))
    assert relay_client(no_key, lambda req: json_reply()).get("/api/sim/orders").json() == {"error": "sim_disabled"}
    # 送り先はプロジェクト名から推し量らない。書いていなければ、どこにもトークンを送らない(2026-12-04)
    sent = []
    for url in ("", "http://example-3i5.pages.dev"):
        no_url = dataclasses.replace(sim_cfg, cloud=dataclasses.replace(sim_cfg.cloud, sim_base_url=url))
        assert not no_url.cloud.sim_enabled
        res = relay_client(no_url, lambda req: sent.append(req) or json_reply()).get("/api/sim/orders")
        assert res.status_code == 503
    assert sent == []


def test_other_api_still_refuses_writes(sim_cfg):
    client = relay_client(sim_cfg, lambda req: json_reply())
    assert client.post("/api/weekly/dates", headers={"Origin": "http://localhost:8765"}).status_code == 405


# ---- 基準日の終値 ----


def write_bars(root, day: str, rows: list[dict]) -> None:
    folder = root / "equities__bars__daily"
    folder.mkdir(parents=True, exist_ok=True)
    with gzip.open(folder / f"date={day}.json.gz", "wt", encoding="utf-8") as fh:
        json.dump({"data": rows}, fh)


def bar(code: str, o, h, l, c, adj=1.0):  # noqa: E741
    return {"Code": code, "O": o, "H": h, "L": l, "C": c, "AdjFactor": adj}


def test_closes_use_short_codes_and_skip_missing(tmp_path):
    write_bars(tmp_path, "2026-11-27", [bar("72030", 1, 1, 1, 3384), bar("13010", 1, 1, 1, None)])
    reader = ClosesReader(tmp_path)
    assert reader.closes("2026-11-27") == {"7203": 3384.0}
    assert reader.closes("2026-11-26") == {}


# ---- 土曜の判定(§14.6)----


def order(**kw):
    base = {
        "id": "o1", "code": "7203", "version": 2, "canceled_at": None, "entry": 100, "stop": 95, "target": 115,
        "order_start": "2026-12-01", "order_end": "2026-12-04", "hold_days": 20,
    }
    return {**base, **kw}


def test_judge_uses_the_same_rules_and_skips_canceled(tmp_path):
    write_bars(tmp_path, "2026-12-01", [bar("72030", 101, 102, 99, 100), bar("67580", 50, 51, 49, 50)])
    write_bars(tmp_path, "2026-12-02", [bar("72030", 104, 116, 103, 112), bar("67580", 50, 51, 49, 50)])
    bars = DailyBars(tmp_path)
    results = sim_batch.judge(
        [order(), order(id="o2", canceled_at="2026-12-01T10:00:00+09:00"), order(id="o3", code="6758", entry=40, stop=35, target=60)],
        bars,
        date(2026, 12, 4),
    )
    assert [r["order_id"] for r in results] == ["o1", "o3"]
    first = results[0]
    assert first["order_version"] == 2
    assert (first["status"], first["reason"], first["fill_date"], first["fill_price"]) == ("win", "target", "2026-12-01", 100)
    assert first["exit_price"] == 115
    assert results[1]["status"] == "unfilled"


def test_judge_keeps_future_orders_as_ordering(tmp_path):
    bars = DailyBars(tmp_path)
    [r] = sim_batch.judge([order(order_start="2026-12-07", order_end="2026-12-11")], bars, date(2026, 12, 4))
    assert r["status"] == "ordering"


def test_run_backs_up_judges_and_writes_back(sim_cfg, tmp_path):
    raw = tmp_path / "raw"
    write_bars(raw, "2026-12-01", [bar("72030", 101, 102, 99, 100)])
    cfg = dataclasses.replace(sim_cfg, paths=dataclasses.replace(sim_cfg.paths, jquants_raw=raw))
    posted = {}

    def handler(request: httpx.Request):
        assert request.headers["cf-access-client-secret"] == "s3cret"
        assert "x-sim-via" not in request.headers  # バッチとして呼ぶ
        if request.method == "GET":
            assert request.url.path == "/api/sim/export"
            return json_reply(200, {"orders": [order()], "history": [], "results": [], "meta": []})
        posted.update(json.loads(request.content))
        return json_reply(200, {"ok": True, "count": 1})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        summary = sim_batch.run(cfg, date(2026, 12, 4), write=True, client=client)

    assert summary["count"] == 1 and summary["written"] is True
    assert posted["as_of"] == "2026-12-04"
    assert posted["results"][0]["status"] == "holding"
    folder = cfg.paths.portal_data / "sim"
    assert json.loads((folder / "last.json").read_text())["as_of"] == "2026-12-04"
    backup = folder / "backup" / "sim_20261204.json"
    assert json.loads(backup.read_text())["orders"][0]["id"] == "o1"
    assert oct(backup.stat().st_mode & 0o777) == "0o600"


def test_run_without_write_does_not_post(sim_cfg, tmp_path, capsys):
    methods = []

    def handler(request: httpx.Request):
        methods.append(request.method)
        return json_reply(200, {"orders": [], "history": [], "results": [], "meta": []})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        summary = sim_batch.run(sim_cfg, date(2026, 12, 4), write=False, client=client)
    assert summary["written"] is False
    assert methods == ["GET"]
    assert not (sim_cfg.paths.portal_data / "sim" / "last.json").exists()


def test_backups_keep_26_weeks(tmp_path):
    folder = tmp_path / "backup"
    folder.mkdir()
    for i in range(30):
        (folder / f"sim_2026{i:04d}.json").write_text("{}")
    sim_batch.backup(folder, date(2026, 12, 4), {"orders": []})
    kept = sorted(p.name for p in folder.glob("sim_*.json"))
    assert len(kept) == 26
    assert kept[-1] == "sim_20261204.json"
