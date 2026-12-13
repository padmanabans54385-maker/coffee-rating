# Coffee Vote & Star Reviews

A Flask + SQLite voting and star-review web app where every click atomically increments the vote count in SQLite, sorts the coffee leaderboard live, highlights the current leader, and lets visitors leave 1–5 star-shaped reviews.

![Coffee Vote & Star Reviews Screenshot](docs/screenshot.png)

## Features

- **SQLite Persistence**: Automatically creates `items (id, name, votes)` and `reviews (id, item_id, rating, comment, created_at)` in `coffee.db` and seeds 5 coffees (`Cappuccino`, `Latte`, `Americano`, `Espresso`, `Mocha`).
- **Atomic SQL Voting**: `POST /items/<id>/vote` runs `UPDATE items SET votes = votes + 1 WHERE id = ?` inside an immediate SQLite transaction (`WAL` mode enabled) so fast repeated or concurrent clicks are all counted accurately.
- **Live Sorted Leaderboard & Leader Highlight**: `GET /items` and the frontend sort coffees by votes descending and highlight the current leader with a `★ Leader` badge.
- **404 Handling**: Requests for non-existent items (e.g., `POST /items/999/vote`) return `404 Not Found`.
- **Interactive Star-Shaped Reviews**: Clickable 1–5 SVG star rating picker with hover preview, keyboard navigation, optional tasting notes, average star summaries per coffee, and a recent reviews feed.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Serves the voting and star-review web interface |
| `GET` | `/items` | Lists all coffees sorted by `votes DESC, id ASC` with average star ratings |
| `POST` | `/items/<id>/vote` | Atomically increments `votes` in SQLite; returns `404` if item does not exist |
| `GET` | `/reviews` | Lists the 50 most recent star reviews |
| `POST` | `/items/<id>/reviews` | Saves a `1–5` star review (`{"rating": 5, "comment": "..."}`); returns `404` if item does not exist |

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
