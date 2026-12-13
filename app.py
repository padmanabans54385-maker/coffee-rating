from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from flask import Flask, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "coffee.db"

SEED_COFFEES = (
    "Cappuccino",
    "Latte",
    "Americano",
    "Espresso",
    "Mocha",
)

ITEM_SELECT_SQL = """
SELECT
    items.id,
    items.name,
    items.votes,
    COALESCE(ROUND(AVG(reviews.rating), 1), 0.0) AS avg_rating,
    COUNT(reviews.id) AS review_count
FROM items
LEFT JOIN reviews ON reviews.item_id = items.id
"""


def get_db_connection(db_path: Path | str) -> sqlite3.Connection:
    """Open a configured SQLite connection safe for concurrent requests."""
    conn = sqlite3.connect(str(db_path), timeout=30.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


@contextmanager
def immediate_transaction(conn: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    """Run SQL statements inside an immediate SQLite write transaction."""
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
        conn.execute("COMMIT")
    except Exception:
        conn.execute("ROLLBACK")
        raise


def init_db(db_path: Path | str) -> None:
    """Create tables if missing and seed initial coffee items."""
    conn = get_db_connection(db_path)
    try:
        with immediate_transaction(conn):
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS items (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL UNIQUE,
                    votes INTEGER NOT NULL DEFAULT 0
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS reviews (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    item_id INTEGER NOT NULL,
                    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
                    comment TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
                )
                """
            )
            existing_count = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
            if existing_count == 0:
                conn.executemany(
                    "INSERT INTO items (name, votes) VALUES (?, 0)",
                    [(name,) for name in SEED_COFFEES],
                )
    finally:
        conn.close()


def _serialize_item(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "votes": row["votes"],
        "avg_rating": float(row["avg_rating"]),
        "review_count": row["review_count"],
    }


def _fetch_item(conn: sqlite3.Connection, item_id: int) -> dict[str, Any] | None:
    row = conn.execute(
        f"{ITEM_SELECT_SQL} WHERE items.id = ? GROUP BY items.id",
        (item_id,),
    ).fetchone()
    return _serialize_item(row) if row is not None else None


def create_app(db_path: Path | str | None = None) -> Flask:
    """Create and configure the Flask application."""
    app = Flask(__name__)
    resolved_db = Path(
        db_path or os.environ.get("COFFEE_DB_PATH") or DEFAULT_DB_PATH
    )
    app.config["DATABASE"] = resolved_db

    init_db(resolved_db)

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/items")
    def list_items():
        conn = get_db_connection(app.config["DATABASE"])
        try:
            rows = conn.execute(
                f"""
                {ITEM_SELECT_SQL}
                GROUP BY items.id
                ORDER BY items.votes DESC, items.id ASC
                """
            ).fetchall()
            return jsonify([_serialize_item(row) for row in rows]), 200
        finally:
            conn.close()

    @app.post("/items/<int:item_id>/vote")
    def vote_item(item_id: int):
        conn = get_db_connection(app.config["DATABASE"])
        try:
            with immediate_transaction(conn):
                cursor = conn.execute(
                    "UPDATE items SET votes = votes + 1 WHERE id = ?",
                    (item_id,),
                )
                if cursor.rowcount == 0:
                    return jsonify({"error": "Item not found"}), 404

                item = _fetch_item(conn, item_id)
                return jsonify(item), 200
        finally:
            conn.close()

    @app.get("/reviews")
    def list_reviews():
        conn = get_db_connection(app.config["DATABASE"])
        try:
            rows = conn.execute(
                """
                SELECT
                    reviews.id,
                    reviews.item_id,
                    items.name AS item_name,
                    reviews.rating,
                    reviews.comment,
                    reviews.created_at
                FROM reviews
                JOIN items ON items.id = reviews.item_id
                ORDER BY reviews.id DESC
                LIMIT 50
                """
            ).fetchall()
            return jsonify([dict(row) for row in rows]), 200
        finally:
            conn.close()

    @app.post("/items/<int:item_id>/reviews")
    def create_review(item_id: int):
        payload = request.get_json(silent=True) or {}
        raw_rating = payload.get("rating")
        if (
            isinstance(raw_rating, bool)
            or not isinstance(raw_rating, int)
            or not (1 <= raw_rating <= 5)
        ):
            return jsonify({"error": "Rating must be an integer between 1 and 5"}), 400

        comment = str(payload.get("comment") or "").strip()[:300]

        conn = get_db_connection(app.config["DATABASE"])
        try:
            with immediate_transaction(conn):
                exists = conn.execute(
                    "SELECT 1 FROM items WHERE id = ?",
                    (item_id,),
                ).fetchone()
                if exists is None:
                    return jsonify({"error": "Item not found"}), 404

                cursor = conn.execute(
                    "INSERT INTO reviews (item_id, rating, comment) VALUES (?, ?, ?)",
                    (item_id, raw_rating, comment),
                )
                review_row = conn.execute(
                    """
                    SELECT
                        reviews.id,
                        reviews.item_id,
                        items.name AS item_name,
                        reviews.rating,
                        reviews.comment,
                        reviews.created_at
                    FROM reviews
                    JOIN items ON items.id = reviews.item_id
                    WHERE reviews.id = ?
                    """,
                    (cursor.lastrowid,),
                ).fetchone()
                item = _fetch_item(conn, item_id)
                return jsonify({"review": dict(review_row), "item": item}), 201
        finally:
            conn.close()

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Not found"}), 404

    return app


app = create_app()

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.environ.get("PORT", 5000)),
        debug=False,
        threaded=True,
    )
