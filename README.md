# Coffee Voting Leaderboard

A Flask + SQLite voting web app where every click atomically increments the vote count in SQLite, sorts the coffee leaderboard live, and highlights the current leader.

![Coffee Voting Leaderboard Screenshot](docs/screenshot.png)

## Features

- **SQLite Persistence**: Automatically creates the `items (id, name, votes)` table in `coffee.db` and seeds 6 coffees (`Cappuccino`, `Latte`, `Americano`, `Espresso`, `Mocha`, `Cold Brew`).
- **Atomic SQL Voting**: `POST /items/<id>/vote` runs `UPDATE items SET votes = votes + 1 WHERE id = ?` inside an immediate SQLite transaction (`WAL` mode enabled) so fast repeated or concurrent clicks are all counted accurately.
- **Live Sorted Leaderboard & Leader Highlight**: `GET /items` and the frontend sort coffees by votes descending and highlight the current leader with a `Leader` badge.
- **404 Handling**: Requests for non-existent items (e.g., `POST /items/999/vote`) return `404 Not Found`.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Serves the coffee voting web interface |
| `GET` | `/items` | Lists all coffees sorted by `votes DESC, id ASC` |
| `POST` | `/items/<id>/vote` | Atomically increments `votes` in SQLite; returns `404` if item does not exist |

## Setup & Run Steps

1. **Create and activate a virtual environment**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the server**
   ```bash
   python app.py
   ```
   Then open `http://127.0.0.1:5000` in your browser.

   *(Optional)* Set `PORT` or `COFFEE_DB_PATH` environment variables to customize the listening port or database file location.

## Run Tests

```bash
pytest -v
```
