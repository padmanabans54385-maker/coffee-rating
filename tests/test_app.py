from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from app import create_app


def test_seeded_items_and_sorted_listing(tmp_path: Path):
    db_file = tmp_path / "test_coffee.db"
    app = create_app(db_file)
    client = app.test_client()

    res = client.get("/items")
    assert res.status_code == 200
    items = res.get_json()
    assert len(items) == 6
    assert [item["name"] for item in items] == [
        "Cappuccino",
        "Latte",
        "Americano",
        "Espresso",
        "Mocha",
        "Cold Brew",
    ]
    assert all(item["votes"] == 0 for item in items)


def test_vote_increments_and_sorts_items(tmp_path: Path):
    db_file = tmp_path / "test_coffee.db"
    app = create_app(db_file)
    client = app.test_client()

    for expected in (1, 2, 3):
        vote_res = client.post("/items/6/vote")
        assert vote_res.status_code == 200
        assert vote_res.get_json()["votes"] == expected

    latte_res = client.post("/items/2/vote")
    assert latte_res.status_code == 200
    assert latte_res.get_json()["votes"] == 1

    items = client.get("/items").get_json()
    assert items[0]["name"] == "Cold Brew"
    assert items[0]["votes"] == 3
    assert items[1]["name"] == "Latte"
    assert items[1]["votes"] == 1


def test_unknown_item_returns_404(tmp_path: Path):
    db_file = tmp_path / "test_coffee.db"
    app = create_app(db_file)
    client = app.test_client()

    assert client.post("/items/9999/vote").status_code == 404
    assert client.post("/items/not-an-id/vote").status_code == 404


def test_fast_concurrent_votes_are_all_counted(tmp_path: Path):
    db_file = tmp_path / "test_coffee.db"
    app = create_app(db_file)

    total_clicks = 40

    def send_vote(_idx: int) -> int:
        with app.test_client() as thread_client:
            resp = thread_client.post("/items/1/vote")
            return resp.status_code

    with ThreadPoolExecutor(max_workers=10) as pool:
        statuses = list(pool.map(send_vote, range(total_clicks)))

    assert all(code == 200 for code in statuses)

    items = app.test_client().get("/items").get_json()
    cappuccino = next(item for item in items if item["id"] == 1)
    assert cappuccino["votes"] == total_clicks


def test_votes_persist_across_restart(tmp_path: Path):
    db_file = tmp_path / "test_coffee.db"

    app_first = create_app(db_file)
    client_first = app_first.test_client()
    assert client_first.post("/items/3/vote").status_code == 200
    assert client_first.post("/items/3/vote").status_code == 200

    app_restarted = create_app(db_file)
    client_restarted = app_restarted.test_client()

    items = client_restarted.get("/items").get_json()
    americano = next(item for item in items if item["id"] == 3)
    assert americano["votes"] == 2
