from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from flask import Flask, jsonify, render_template

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "coffee.db"

SEED_COFFEES = (
    "Cappuccino",
    "Latte",
    "Americano",
    "Espresso",
    "Mocha",
    "Cold Brew",
)


def get_db_connection(db_path: Path | str) -> sqlite3.Connection:
    """Open a configured SQLite connection safe for concurrent requests."""
    conn = sqlite3.connect(str(db_path), timeout=30.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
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
    """Create the items table if missing and ensure initial coffees exist."""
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
            conn.executemany(
                "INSERT OR IGNORE INTO items (name, votes) VALUES (?, 0)",
                [(name,) for name in SEED_COFFEES],
            )
    finally:
        conn.close()


def _serialize_item(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "votes": row["votes"],
    }


def _fetch_item(conn: sqlite3.Connection, item_id: int) -> dict[str, Any] | None:
    row = conn.execute(
        "SELECT id, name, votes FROM items WHERE id = ?",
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
                """
                SELECT id, name, votes
                FROM items
                ORDER BY votes DESC, id ASC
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
