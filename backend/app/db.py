import sqlite3
from pathlib import Path

# Resolve DB path relative to repo root
BASE_DIR = Path(__file__).resolve().parents[2]
DB_PATH = BASE_DIR / "data" / "aflix.db"

DB_PATH.parent.mkdir(parents=True, exist_ok=True)


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()
    try:
        cur = conn.cursor()

        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS videos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT,
                path TEXT,
                category TEXT,
                duration INTEGER,
                hls_path TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        # Ensure category column exists for older databases
        try:
            cur.execute("ALTER TABLE videos ADD COLUMN category TEXT")
        except sqlite3.OperationalError:
            pass

        # Ensure duration column exists for older databases
        try:
            cur.execute("ALTER TABLE videos ADD COLUMN duration INTEGER")
        except sqlite3.OperationalError:
            pass

        # Ensure hls_path column exists for older databases
        try:
            cur.execute("ALTER TABLE videos ADD COLUMN hls_path TEXT")
        except sqlite3.OperationalError:
            pass

        conn.commit()
    finally:
        conn.close()
