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

        # ── v3 tables ──

        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                thumbnail_url TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS workflows (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id INTEGER NOT NULL,
                data TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
            )
            """
        )

        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS assets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id INTEGER,
                type TEXT NOT NULL,
                filename TEXT NOT NULL,
                path TEXT NOT NULL,
                original_name TEXT,
                size_bytes INTEGER,
                metadata TEXT,
                source TEXT NOT NULL DEFAULT 'upload',
                job_id INTEGER,
                node_id TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL
            )
            """
        )

        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id INTEGER NOT NULL,
                workflow_snapshot TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'queued',
                error_message TEXT,
                started_at DATETIME,
                finished_at DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
            )
            """
        )

        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS node_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id INTEGER NOT NULL,
                node_id TEXT NOT NULL,
                node_type TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                input_data TEXT,
                output_data TEXT,
                error_message TEXT,
                started_at DATETIME,
                finished_at DATETIME,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
            )
            """
        )

        # ── v3 indexes ──
        cur.execute("CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON projects(updated_at DESC)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_workflows_project_id ON workflows(project_id)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_assets_project_id ON assets(project_id)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_assets_created_at ON assets(created_at DESC)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_jobs_project_id ON jobs(project_id)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_node_tasks_job_id ON node_tasks(job_id)")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_node_tasks_status ON node_tasks(status)")

        conn.commit()
    finally:
        conn.close()
